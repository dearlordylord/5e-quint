// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS
// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.HEROIC_INSPIRATION_REROLL
// A saving throw keeps the decisions made on its roll when a Reaction
// interrupts what asked for it. The interrupted attack or spell can go on from
// a point where the save isn't asked for again: a ward that ended, a ray or a
// step of the hit already dealt with. The save is settled there, and costs
// nothing more.
// RAW: .references/srd-5.2.1/spells.md, "Sanctuary": "The spell ends if the
// warded creature makes an attack roll, casts a spell, or deals damage."
// "Shield": a Reaction "which you take when you are hit by an attack roll".
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Match } from "effect";
import { describe, expect, test } from "vitest";
import { D20_TEST_REROLL_ROLLER_REQUIRED_MESSAGE } from "./battle-reducer/d20-test-reroll-fills.ts";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterSeed,
  combatantHasBardicInspirationDie,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFill,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  grapplerUnitRefs,
  legendaryGoblinStatBlock,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  statBlockCreatureInit,
  targetFill,
  triggeredUseDecisionFill,
  withBardicInspirationDie,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleD20TestOutcome,
  type BattleFill,
  type BattleHole,
} from "./battle-state-execution.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  castReactionSpell,
  castThroughReactions,
  reopenedCast,
  type PendingCast,
  nobodyReacts,
} from "./spell-cast-reactions.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  rayOfFrostUnitId,
  spellCasterId as defenderId,
  spellTargetId as attackerId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole as requireInitialHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const watcherId = combatantId("decided-saves-watcher");

type AttackSpell = "scorching_ray" | "ice_knife";
type Protection = "sanctuary" | "concentration";
/** How the roller of the save uses its Heroic Inspiration. */
type Decision = "decline" | "reroll";

/** Hits an Armor Class of 12, but not once Shield raises it. */
const HIT = { total: 14, naturalD20: 10 } as const;
const CHROMATIC_ORB = "chromatic_orb";
const declineReroll = {
  kind: "decline",
  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
} as const;
const single = (naturalD20: number) =>
  ({ tag: "single", naturalD20: DieRollResult(naturalD20) }) as const;

const pass = (state: BattleState, actorId: CombatantId) =>
  requireResolved(endTurn({ state, actorId })).state;

/**
 * The attacker's turn against a defender who has Shield, and either Sanctuary
 * on itself or a Readied spell it concentrates on. The creature that will make
 * the save has Heroic Inspiration: the attacker against the ward, the defender
 * for its Concentration.
 */
function castersBattle(
  spell: AttackSpell,
  protection: Protection,
  inspired: boolean,
): BattleRuntimeSession {
  const inspiration = inspired
    ? HEROIC_INSPIRATION_AVAILABLE
    : NO_HEROIC_INSPIRATION;
  const session = spellBattle({
    cantrips: [spellRecord(rayOfFrostUnitId)],
    preparedSpells: [spellRecord("shield"), spellRecord("sanctuary")],
    spellSlots: [{ spellLevel: 1, count: 3 }],
    casterHp: 40,
    casterMaxHp: 40,
    targetHp: 40,
    targetMaxHp: 40,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(spell)],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    }),
    casterHeroicInspiration:
      protection === "concentration" ? inspiration : NO_HEROIC_INSPIRATION,
    targetHeroicInspiration:
      protection === "sanctuary" ? inspiration : NO_HEROIC_INSPIRATION,
    extraTargetIds: [watcherId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
  });
  // The watcher Readies its ray on the round before, for the damage that
  // Ice Knife's attack deals before its burst.
  const watched =
    spell === "ice_knife"
      ? pass(
          readyRay(
            session,
            pass(pass(session.state, defenderId), attackerId),
            watcherId,
            "afterDamage",
          ),
          watcherId,
        )
      : session.state;
  return battleRuntimeSessionForTest({
    ...session,
    state: pass(
      protection === "sanctuary"
        ? warded(session, watched)
        : readyRay(session, watched, defenderId, "saveFailed"),
      defenderId,
    ),
  });
}

/** The creature casts Sanctuary on itself. */
function warded(
  session: BattleRuntimeSession,
  state: BattleState,
  casterId: CombatantId = defenderId,
): BattleState {
  const { subject, initialHoles } = bonusSpellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: "sanctuary",
  });
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        spellTargetListFillForTest(
          requireInitialHole(initialHoles, "spellTargetList"),
          casterId,
          casterId,
        ),
      ],
    }),
  ).state;
}

/** The creature holds a Ray of Frost, which it concentrates on. */
function readyRay(
  session: BattleRuntimeSession,
  state: BattleState,
  actorId: CombatantId,
  trigger: BattleReadiedSpellTrigger,
): BattleState {
  return requireResolved(
    resolveReadySpellForTest({
      state,
      actorId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        actorId,
        cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
      ),
      trigger,
    }),
  ).state;
}

/** The outcome of a save that ends up successful, once its roller decided. */
function savedOutcome(
  decision: Decision,
  offered: boolean,
): BattleD20TestOutcome {
  if (decision === "decline")
    return {
      succeeded: true,
      d20TestRoll: single(18),
      ...(offered
        ? {
            d20TestRerolls: [declineReroll] as const,
          }
        : {}),
    };
  return offered
    ? {
        succeeded: false,
        d20TestRoll: single(4),
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
            replacement: { succeeded: true, d20TestRoll: single(18) },
          },
        ],
      }
    : { succeeded: false, d20TestRoll: single(4) };
}

type SaveHole = Extract<
  BattleHole,
  {
    readonly kind:
      | "concentrationSavingThrow"
      | "targetingSaveInterdictionOutcome";
  }
>;

function saveFill(hole: SaveHole, outcome: BattleD20TestOutcome): BattleFill {
  return hole.kind === "concentrationSavingThrow"
    ? { kind: hole.kind, holeId: hole.holeId, value: outcome }
    : { kind: hole.kind, holeId: hole.holeId, value: outcome };
}

function hasHeroicInspiration(state: BattleState, id: CombatantId): boolean {
  const { origin } = requireCombatant(state, id);
  return (
    origin.kind === "character" && origin.heroicInspiration.tag === "available"
  );
}

/** Answers the attacker's spell: each attack hits, each save succeeds. */
function spellAnswers(decision: Decision, asked: string[] = []) {
  let rerolled = false;
  const save = (hole: SaveHole) => {
    const offered = hole.heroicInspirationRerolls !== undefined;
    asked.push(offered ? `${hole.kind} again` : hole.kind);
    // Once the reroll is spent, the later saves succeed on their roll.
    const outcome = savedOutcome(
      rerolled && !offered ? "decline" : decision,
      offered,
    );
    rerolled ||= offered && decision === "reroll";
    return saveFill(hole, outcome);
  };
  return (question: BattleHole): BattleFill =>
    Match.value(question).pipe(
      Match.discriminators("kind")({
        targetChoice: (hole) =>
          spellTargetFill(hole, "", attackerId, defenderId),
        targetingSaveInterdictionOutcome: save,
        concentrationSavingThrow: save,
        attackRoll: (hole) =>
          attackRollFill(hole, {
            ...HIT,
            ...(hole.heroicInspirationRerolls === undefined
              ? {}
              : {
                  d20TestRerolls: [declineReroll],
                }),
          }),
        savingThrowOutcome: (hole) =>
          savingThrowOutcomeFill(hole, [
            { targetId: defenderId, succeeded: true, withoutRoll: true },
          ]),
        rolledDice: (hole) =>
          damageRollFillWithGroups(hole, [
            hole.label.includes("1d10") ? [1] : [1, 1],
          ]),
      }),
      Match.orElse((hole) => {
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    );
}

function castAtDefender(input: {
  readonly spell: AttackSpell;
  readonly protection: Protection;
  readonly decision: Decision;
  readonly inspired?: boolean;
  readonly decide: Parameters<typeof castThroughReactions>[0]["decide"];
}) {
  const session = castersBattle(
    input.spell,
    input.protection,
    input.inspired ?? true,
  );
  const saves: string[] = [];
  const cast = castThroughReactions({
    session,
    subject: spellAct({ session, spellId: input.spell }).subject,
    reopen: reopenedCast,
    answer: spellAnswers(input.decision, saves),
    decide: input.decide,
  });
  const roller = input.protection === "sanctuary" ? attackerId : defenderId;
  return {
    outcome: cast.outcome,
    windows: cast.windows.length,
    saves: saves.length,
    damage:
      requireCombatant(session.state, defenderId).hp -
      requireCombatant(cast.state, defenderId).hp,
    heroicInspiration: hasHeroicInspiration(cast.state, roller),
  };
}

describe("a decided save the resumed spell doesn't ask for again", () => {
  test.each([
    // The Heroic Inspiration kept is offered on each ray's ward save.
    { decision: "decline", saves: 6, heroicInspiration: true },
    { decision: "reroll", saves: 4, heroicInspiration: false },
  ] as const)(
    "a ray after the one whose ward save was decided still hits: $decision",
    ({ decision, saves, heroicInspiration }) => {
      expect(
        castAtDefender({
          spell: "scorching_ray",
          protection: "sanctuary",
          decision,
          decide: nobodyReacts,
        }),
      ).toEqual({
        outcome: "settled",
        windows: 3,
        saves,
        damage: 6,
        heroicInspiration,
      });
    },
  );

  test.each([
    { decision: "decline", heroicInspiration: true },
    { decision: "reroll", heroicInspiration: false },
  ] as const)(
    "the warded creature can cast Shield, which ends the ward: $decision",
    ({ decision, heroicInspiration }) => {
      expect(
        castAtDefender({
          spell: "scorching_ray",
          protection: "sanctuary",
          decision,
          decide: castReactionSpell,
        }),
      ).toEqual({
        outcome: "settled",
        windows: 1,
        saves: 2,
        damage: 0,
        heroicInspiration,
      });
    },
  );

  test.each([
    { decision: "decline", heroicInspiration: true },
    { decision: "reroll", heroicInspiration: false },
  ] as const)(
    "a spell's burst follows the attack whose ward save was decided: $decision",
    ({ decision, heroicInspiration }) => {
      expect(
        castAtDefender({
          spell: "ice_knife",
          protection: "sanctuary",
          decision,
          decide: nobodyReacts,
        }),
      ).toEqual({
        outcome: "settled",
        windows: 2,
        saves: 2,
        damage: 1,
        heroicInspiration,
      });
    },
  );

  test.each([
    { decision: "decline", saves: 6, heroicInspiration: true },
    { decision: "reroll", saves: 4, heroicInspiration: false },
  ] as const)(
    "a ray after a decided Concentration save still hits: $decision",
    ({ decision, saves, heroicInspiration }) => {
      expect(
        castAtDefender({
          spell: "scorching_ray",
          protection: "concentration",
          decision,
          decide: nobodyReacts,
        }),
      ).toEqual({
        outcome: "settled",
        windows: 3,
        saves,
        damage: 6,
        heroicInspiration,
      });
    },
  );

  test.each(["sanctuary", "concentration"] as const)(
    "a roller with nothing to decide is the control: %s",
    (protection) => {
      expect(
        castAtDefender({
          spell: "scorching_ray",
          protection,
          decision: "decline",
          inspired: false,
          decide: nobodyReacts,
        }),
      ).toEqual({
        outcome: "settled",
        windows: 3,
        saves: 3,
        damage: 6,
        heroicInspiration: false,
      });
    },
  );
});

const bystanderId = combatantId("decided-saves-bystander");

/**
 * The watcher's turn. The attacker holds Chromatic Orb for a hit, and has
 * Heroic Inspiration; the defender has Shield, and Sanctuary on itself.
 */
function readiedOrbBattle(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord("shield"), spellRecord("sanctuary")],
    spellSlots: [{ spellLevel: 1, count: 2 }],
    casterHp: 40,
    casterMaxHp: 40,
    targetHeroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(CHROMATIC_ORB)],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
    extraTargetIds: [watcherId, bystanderId],
    extraTargetHp: 40,
    extraTargetMaxHp: 40,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord("fire_bolt")],
      preparedSpells: [],
      spellSlots: [],
    }),
  });
  const attackerTurn = pass(warded(session, session.state), defenderId);
  const { subject } = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state: attackerTurn }),
    spellId: CHROMATIC_ORB,
  });
  const readied = requireResolved(
    resolveReadySpellForTest({
      state: attackerTurn,
      actorId: attackerId,
      procedureRef: subject.procedureRef,
      trigger: "attackHit",
    }),
  ).state;
  return battleRuntimeSessionForTest({
    ...session,
    state: pass(readied, attackerId),
  });
}

/** The Fire Bolt's target, the orb's, then the creature the orb leaps to. */
function orbTargets() {
  const steps = [
    { spellId: "fire_bolt", casterId: watcherId, targetId: bystanderId },
    { spellId: CHROMATIC_ORB, casterId: attackerId, targetId: defenderId },
    { spellId: CHROMATIC_ORB, casterId: attackerId, targetId: bystanderId },
  ];
  let asked = 0;
  return (hole: Extract<BattleHole, { readonly kind: "targetChoice" }>) => {
    const step = steps[asked++];
    if (step === undefined) throw new Error("Expected three targets.");
    const fill = spellTargetFill(
      hole,
      step.spellId,
      step.casterId,
      step.targetId,
    );
    return asked < steps.length
      ? fill
      : {
          ...fill,
          spatialFacts: [
            ...(fill.spatialFacts ?? []),
            {
              kind: "spellLeapTargetWithinRange" as const,
              previousTargetId: defenderId,
              targetId: step.targetId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(hole),
              rangeFeet: movementFeet(30),
            },
          ],
        };
  };
}

test.each(["decline", "reroll"] as const)(
  "a spell released in one window goes on after Shield in the next ends the ward: %s",
  (decision) => {
    const session = readiedOrbBattle();
    const target = orbTargets();
    const answer = spellAnswers(decision);
    const cast = castThroughReactions({
      session,
      subject: spellAct({ session, spellId: "fire_bolt" }).subject,
      reopen: reopenedCast,
      decide: (responderId, state) =>
        responderId === attackerId
          ? releaseReadied(responderId, state)
          : castReactionSpell(responderId, state),
      answer: (question) =>
        Match.value(question).pipe(
          Match.discriminators("kind")({
            targetChoice: target,
            damageTypeChoice: (hole): BattleFill =>
              damageTypeChoiceFill(hole, "fire"),
            // Hits through Shield, so the orb deals damage and can leap.
            attackRoll: (hole): BattleFill => {
              const fill = attackRollFill(hole, { total: 25, naturalD20: 15 });
              return hole.heroicInspirationRerolls === undefined
                ? fill
                : {
                    ...fill,
                    value: { ...fill.value, d20TestRerolls: [declineReroll] },
                  };
            },
            rolledDice: (hole): BattleFill =>
              damageRollFillWithGroups(hole, [
                hole.label.includes("1d10") ? [1] : [1, 1, 2],
              ]),
          }),
          Match.orElse(answer),
        ),
    });
    const hurt = (id: CombatantId) => 40 - requireCombatant(cast.state, id).hp;
    expect({
      outcome: cast.outcome,
      windows: cast.windows,
      defender: hurt(defenderId),
      // The orb's leap and the Fire Bolt.
      bystander: hurt(bystanderId),
      heroicInspiration: hasHeroicInspiration(cast.state, attackerId),
    }).toEqual({
      outcome: "settled",
      windows: [attackerId, defenderId],
      defender: 4,
      bystander: 5,
      heroicInspiration: decision === "decline",
    });
  },
);

describe("a decided ward save before an attack whose damage a Reaction answers", () => {
  const cuttingWords = cuttingWordsDamageOnlyUnit();
  const session = startBattleSessionRight({
    battleId: battleId("battle-ward-save-damage-reaction"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord(rayOfFrostUnitId)],
          preparedSpells: [spellRecord("sanctuary")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Lore Bard",
        initiative: 15,
        classLevels: [{ className: "bard", level: 3 }],
        attack: null,
        resources: [cuttingWordsResource({ unit: cuttingWords })],
        characterUnitRefs: [
          {
            unit: cuttingWords,
            supportProfiles: ["reactionRollOrDamageReduction"],
          },
        ],
      }),
      statBlockCreatureInit({
        initiative: 10,
        statBlock: legendaryGoblinStatBlock(),
      }),
    ],
  });
  const attackersTurn = battleRuntimeSessionForTest({
    ...session,
    state: pass(
      pass(
        warded(
          session,
          readyRay(session, session.state, wizardId, "saveFailed"),
          wizardId,
        ),
        wizardId,
      ),
      fighterId,
    ),
  });

  test.each([
    { name: "nothing to decide", naturalD20: 18, choice: {} },
    {
      name: "the choice to succeed",
      naturalD20: 4,
      choice: { failedSavingThrowSuccess: { kind: "succeed" } },
    },
  ] as const)(
    "lets the damaged creature keep its Concentration: $name",
    ({ naturalD20, choice }) => {
      const asked: string[] = [];
      const finished = castThroughReactions({
        session: attackersTurn,
        subject: statBlockAttackSubjectForTest(
          attackersTurn.state,
          goblinId,
          "Scimitar",
          "actions",
        ),
        reopen: reopenedCast,
        answer: (question) => {
          asked.push(question.kind);
          return Match.value(question).pipe(
            Match.discriminators("kind")({
              targetChoice: (hole): BattleFill => targetFill(hole, wizardId),
              targetingSaveInterdictionOutcome: (hole): BattleFill => ({
                kind: "targetingSaveInterdictionOutcome",
                holeId: hole.holeId,
                value: {
                  succeeded: naturalD20 === 18,
                  d20TestRoll: single(naturalD20),
                  ...(hole.failedSavingThrowSuccesses === undefined
                    ? {}
                    : choice),
                },
              }),
              attackRoll: (hole): BattleFill =>
                attackRollFill(hole, { total: 25, naturalD20: 15 }),
              rolledDice: (hole): BattleFill => damageRollFill(hole, 1),
              concentrationSavingThrow: (hole): BattleFill => ({
                kind: "concentrationSavingThrow",
                holeId: hole.holeId,
                value: { succeeded: true, d20TestRoll: single(18) },
              }),
            }),
            Match.orElse((hole) => {
              throw new Error(`Unexpected question: ${hole.kind}.`);
            }),
          );
        },
        decide: nobodyReacts,
      });
      expect(finished.outcome).toBe("settled");
      expect(finished.windows).toEqual([fighterId]);
      expect(asked.at(-1)).toBe("concentrationSavingThrow");
      expect(finished.state.readiedSpells.has(wizardId)).toBe(true);
    },
  );
});

/** The Fighter's turn, with the Wizard's ray Readied for a failed save. */
function punchAndGrabBattle(inspiredGoblin: boolean): BattleRuntimeSession {
  const session = startBattleSessionRight({
    battleId: battleId("battle-punch-and-grab-reaction"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 30,
        attack: null,
        spellcasting: wizardSpellcasting(),
      }),
      characterSeed({
        initiative: 20,
        characterUnitRefs: grapplerUnitRefs(),
      }),
      statBlockCreatureInit({
        initiative: 10,
        statBlock: legendaryGoblinStatBlock(),
      }),
    ],
  });
  const state = pass(
    readyRay(session, session.state, wizardId, "saveFailed"),
    wizardId,
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: inspiredGoblin ? withBardicInspirationDie(state, goblinId) : state,
  });
}

/** The creature releases the spell it holds. */
function releaseReadied(
  responderId: CombatantId,
  state: BattleState,
): BattleInterruptDecision {
  const readied = state.readiedSpells.get(responderId);
  if (readied === undefined) throw new Error("Expected a Readied spell.");
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: readied.procedureRef,
      fills: [],
    },
  };
}

describe("a decided save against Punch and Grab before the attack's damage", () => {
  const punch = (
    inspiredGoblin: boolean,
    decide: Parameters<typeof castThroughReactions>[0]["decide"],
  ) => {
    const session = punchAndGrabBattle(inspiredGoblin);
    const finished = castThroughReactions({
      session,
      subject: fighterAttackSubject(session.state, "Unarmed Strike"),
      reopen: reopenedCast,
      decide,
      answer: (question) =>
        Match.value(question).pipe(
          Match.discriminators("kind")({
            targetChoice: (hole) => targetFill(hole, goblinId),
            attackRoll: (hole) =>
              attackRollFill(hole, { total: 20, naturalD20: 15 }),
            simultaneousEffectOrder: (hole) =>
              simultaneousEffectOrderFill(hole, [
                "Punch and Grab",
                "The attack's damage",
              ]),
            triggeredUseDecision: (hole) =>
              triggeredUseDecisionFill(hole, "use"),
            grappleOutcome: (hole): BattleFill => {
              if (hole.mode !== "grappleSave")
                throw new Error("Expected the target's save.");
              return {
                kind: "grappleOutcome",
                holeId: hole.holeId,
                value: {
                  succeeded: false,
                  d20TestRoll: single(4),
                  ...(inspiredGoblin &&
                  (hole.bardicInspirationDice !== undefined ||
                    hole.failedSavingThrowSuccesses !== undefined)
                    ? {
                        d20TestAddedDice: [
                          {
                            kind: "addDie",
                            effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
                            dieRoll: DieRollResult(1),
                            succeeded: false,
                          },
                        ] as const,
                      }
                    : {}),
                  ...(hole.failedSavingThrowSuccesses === undefined
                    ? {}
                    : {
                        failedSavingThrowSuccess: { kind: "decline" } as const,
                      }),
                },
              };
            },
            rolledDice: (hole) => damageRollFill(hole, 1),
          }),
          Match.orElse((hole) => {
            throw new Error(`Unexpected question: ${hole.kind}.`);
          }),
        ),
    });
    const goblin = requireCombatant(finished.state, goblinId);
    return {
      outcome: finished.outcome,
      windows: finished.windows,
      grapples: finished.state.grapples.length,
      hurt: goblin.hp < requireCombatant(session.state, goblinId).hp,
      bardicDie: combatantHasBardicInspirationDie(finished.state, goblinId),
    };
  };
  const settled = {
    outcome: "settled",
    windows: [wizardId],
    grapples: 1,
    hurt: true,
    bardicDie: false,
  };

  test.each([
    { name: "a declined window", decide: nobodyReacts },
    { name: "a spell released in it", decide: releaseReadied },
  ])("goes on to the damage after $name", ({ decide }) => {
    expect(punch(false, decide)).toEqual(settled);
  });

  test("spends the die added to the failed save once", () => {
    expect(punch(true, nobodyReacts)).toEqual(settled);
  });
});

test("a decided save nobody asked for is refused while a spell resumes", () => {
  const session = castersBattle("scorching_ray", "sanctuary", true);
  const { subject } = spellAct({ session, spellId: "scorching_ray" });
  let pending: PendingCast | undefined;
  castThroughReactions({
    session,
    subject,
    answer: spellAnswers("decline"),
    reopen: (current) => {
      const frontier = current.session.state.interruptStack.at(-1);
      if (pending === undefined && frontier?.kind === "replayContinuation")
        pending = current;
      return current;
    },
    decide: nobodyReacts,
  });
  if (pending === undefined) throw new Error("Expected a resumed spell.");
  const unasked: BattleFill = {
    kind: "targetingSaveInterdictionOutcome",
    holeId: holeId("battle:targeting-save-interdiction:unasked"),
    value: savedOutcome("decline", true),
  };
  expect(
    settleBattleRuntimeTransaction({
      ...pending,
      operation: { kind: "ordinarySubject", subject, fills: [unasked] },
    }),
  ).toMatchObject({
    tag: "invalid",
    resolution: { message: D20_TEST_REROLL_ROLLER_REQUIRED_MESSAGE },
  });
});
