// Chromatic Orb deals each hit's damage before it leaps, and each answer after
// a Reaction window resumes the cast. However many Reactions open on the way,
// each hit deals its damage once and no window opens twice.
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { Match } from "effect";
import { assert, describe, expect, test } from "vitest";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  restoreBattleRuntimeContinuation,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  characterSpellInvocationRefForProcedureRefForTest,
  battleProcedureExecutionRefForSpellHoleForTest,
  concentrationSavingThrowFill,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  discoverBattleActs,
  endTurn,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  wizardSpellcasting,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  castThroughReactions,
  castReactionSpell,
  hellishRebukeAt,
  reopenedCast,
  restoredCast,
  savedCast,
  type SavedCast,
  nobodyReacts,
} from "./spell-cast-reactions.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  greaseAreaId,
  rayOfFrostUnitId,
  unitLibrary,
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
  counterspell = false,
  allySpells = [],
  beforeTurn = (session) => session.state,
  ...options
}: {
  readonly wizardSpells?: readonly string[];
  readonly counterspell?: boolean;
  /** The spells that the ally and the guard both have. */
  readonly allySpells?: readonly string[];
  /** What the wizard does on the turn before the attacker's. */
  readonly beforeTurn?: (session: BattleRuntimeSession) => BattleState;
} & Pick<
  Parameters<typeof spellBattle>[0],
  | "targetHp"
  | "casterHp"
  | "casterClassLevels"
  | "casterUnitRefs"
  | "casterResources"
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
      spellSlots: [
        { spellLevel: 1, count: 1 },
        ...(counterspell ? [{ spellLevel: 3 as const, count: 1 }] : []),
      ],
    }),
    ...(counterspell
      ? { targetClassLevels: [{ className: "wizard" as const, level: 5 }] }
      : {}),
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [
        spellRecord(CHROMATIC_ORB),
        ...(counterspell ? [spellRecord("counterspell")] : []),
      ],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
        ...(counterspell ? [{ spellLevel: 3 as const, count: 1 }] : []),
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
  readonly seesCaster?: boolean;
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
          const target = orbTargetFill(hole, step.target, previous);
          if (hole.damageTakenReactionRequests === undefined) return target;
          const facts = damageSourceFactsAsAsked(hole, {
            nearSourceId: attackerId,
            reactorIds: [wizardId, allyId, guardId],
            reactorSeesSource: step.seesCaster ?? true,
          });
          return {
            ...target,
            spatialFacts: [
              ...(target.spatialFacts ?? []),
              ...facts.filter((fact) => fact.reactorId === step.target),
            ],
          };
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
  ...reactions
}: {
  readonly session: BattleRuntimeSession;
  readonly chain: readonly ChainStep[];
  readonly subject?: BattleSubject;
} & Pick<Parameters<typeof castThroughReactions>[0], "decide" | "reopen">) {
  const { state, ...cast } = castThroughReactions({
    session,
    subject,
    answer: orbAnswers(chain),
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

function readiedOrb(
  session: BattleRuntimeSession,
  slotLevel: 1 | 2,
  trigger: "saveFailed" | "spellCast" = "saveFailed",
) {
  const { subject } = spellAct({ session, spellId: CHROMATIC_ORB, slotLevel });
  if (subject.tag !== "actionSpell") throw new Error("Expected an action.");
  const { state } = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: attackerId,
      procedureRef: subject.procedureRef,
      trigger,
    }),
  );
  return {
    session: battleRuntimeSessionForTest({ ...session, state }),
    subject: {
      tag: "runtimeCommand",
      command: "releaseReadiedSpell",
      actorId: attackerId,
      readiedSpellCasterId: attackerId,
      procedureRef: subject.procedureRef,
    } as const,
  };
}

function wizardTurnWithReadiedOrb(ready: ReturnType<typeof readiedOrb>) {
  const session = battleRuntimeSessionForTest({
    ...ready.session,
    state: [attackerId, allyId, guardId].reduce(
      (state, actorId) => requireResolved(endTurn({ state, actorId })).state,
      ready.session.state,
    ),
  });
  return {
    session,
    release: {
      kind: "resolve",
      responderId: attackerId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: ready.subject.procedureRef,
        fills: [],
      },
    } as const,
  };
}

function hitPoints(state: BattleState, id: CombatantId): number {
  const creature = state.combatants.get(id);
  if (creature === undefined) throw new Error("Expected the creature.");
  return Number(creature.hp);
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

function magicInitiateOrbBattle(freeSpell: typeof CHROMATIC_ORB | "shield") {
  const feat = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  const wizard = unitLibrary.requireUnit("class_wizard");
  if (
    feat.kind !== "feat" ||
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation"
  )
    throw new Error(
      "Expected Magic Initiate (Wizard) and the Wizard spell list.",
    );
  const granted = spellRecord(freeSpell);
  return spellBattle({
    casterHp: 40,
    casterMaxHp: 40,
    preparedSpells: [
      spellRecord(freeSpell === CHROMATIC_ORB ? "shield" : CHROMATIC_ORB),
    ],
    spellSlots: [{ spellLevel: 1, count: 2 }],
    casterUnitRefs: [{ unit: feat, supportProfiles: [] }],
    casterResources: [
      {
        unit: feat,
        spellAccessFreeCast: { spellId: granted.id, count: 1 },
        usesRemaining: 1,
      },
    ],
    casterSpellAccesses: [
      {
        source: {
          tag: "feat",
          sourceUnit: feat,
          spellList: {
            className: wizard.className,
            ...classSpellListForSpellcastingClassRecord(wizard),
          },
        },
        spellcastingAbilityModifier: 3,
        cantrips: [spellRecord("acid_splash"), spellRecord("light")],
        levelOneSpell: granted,
      },
    ],
  });
}

describe("Reactions to Chromatic Orb", () => {
  test.each([
    ["Orb", false],
    ["Orb", true],
    ["Shield", false],
    ["Shield", true],
  ] as const)(
    "a third mage casts Counterspell on %s (save succeeds: %s)",
    (site, saved) => {
      const session = orbBattle({
        wizardSpells: ["shield"],
        allySpells: ["counterspell"],
        counterspell: true,
      });
      const act = spellAct({ session, spellId: CHROMATIC_ORB, slotLevel: 1 });
      const answer = orbAnswers(at(wizardId));
      const interruptedId = site === "Orb" ? attackerId : wizardId;
      const sight = (holes: readonly BattleHole[]): BattleFill[] => {
        const question = holes.find((h) => "spellCastReactionRequests" in h);
        if (question === undefined) return [];
        // The original caster cannot pay for Counterspell on Shield or on its interruption.
        const ids = question.spellCastReactionRequests.map((r) => r.reactorId);
        expect(ids).not.toContain(attackerId);
        return [
          {
            kind: "targetSpatialFacts",
            holeId: question.holeId,
            spatialFacts: question.spellCastReactionRequests.map(
              ({ requiresVisibleCaster: _requiresSight, ...r }) => ({
                ...r,
                reactorCanSeeCaster:
                  r.reactorId === allyId && r.casterId === interruptedId,
              }),
            ),
          },
        ];
      };
      const initial = sight(act.initialHoles);
      const result = castThroughReactions({
        session,
        subject: act.subject,
        reopen: reopenedCast,
        firstFills: initial,
        decide(id, state) {
          return castReactionSpell(id, state, sight);
        },
        answer(hole) {
          if (hole.kind === "savingThrowOutcome")
            return savingThrowOutcomeFill(hole, [
              {
                targetId: interruptedId,
                succeeded: saved,
                naturalD20: saved ? 18 : 2,
              },
            ]);
          if (hole.kind === "rolledDice")
            return damageRollFillWithGroups(hole, [[1, 2, 3]]);
          return answer(hole);
        },
      });
      expect(result.outcome).toBe("settled");

      const orbCountered = site === "Orb" && !saved;
      const shieldCountered = site === "Shield" && !saved;
      expect(
        hitPoints(session.state, wizardId) - hitPoints(result.state, wizardId),
      ).toBe(shieldCountered ? 6 : 0);
      expect(result.windows).toEqual(
        site === "Shield"
          ? [wizardId, allyId]
          : saved
            ? [allyId, wizardId]
            : [allyId],
      );
      expect(result.state.currentTurnResources.actionTakenThisTurn).toBe(true);
      function expectCosts(
        id: CombatantId,
        level: number,
        spent: number,
        reactionAvailable: boolean,
      ) {
        const creature = result.state.combatants.get(id);
        assert(creature?.origin.kind === "character");
        expect(creature.reactionAvailable).toBe(reactionAvailable);
        expect(
          creature.origin.spellcasting?.spellSlots.find(
            (s) => s.spellLevel === level,
          )?.expended,
        ).toBe(spent);
      }
      expectCosts(attackerId, 1, orbCountered ? 0 : 1, true);
      expectCosts(
        wizardId,
        1,
        orbCountered || shieldCountered ? 0 : 1,
        orbCountered,
      );
      expectCosts(allyId, 3, 1, false);
    },
  );

  test.each([
    { mode: "live", freeSpell: null },
    { mode: "restored", freeSpell: null },
    { mode: "live", freeSpell: CHROMATIC_ORB },
    { mode: "restored", freeSpell: CHROMATIC_ORB },
    { mode: "live", freeSpell: "shield" },
    { mode: "restored", freeSpell: "shield" },
  ] as const)(
    "Shield against the caster's own critical hit uses at most one slot across both spells ($mode, free spell: $freeSpell)",
    ({ mode, freeSpell }) => {
      const session =
        freeSpell !== null
          ? magicInitiateOrbBattle(freeSpell)
          : spellBattle({
              casterHp: 40,
              casterMaxHp: 40,
              preparedSpells: [
                spellRecord(CHROMATIC_ORB),
                spellRecord("shield"),
              ],
              spellSlots: [{ spellLevel: 1, count: 2 }],
            });
      const act = discoverBattleActs(session).find(
        ({ subject, presentation }) =>
          subject.tag === "actionSpell" &&
          subject.mode.tag === "cast" &&
          presentation.kind === "spell" &&
          presentation.invocation.spellId === CHROMATIC_ORB &&
          presentation.invocation.tag ===
            (freeSpell === CHROMATIC_ORB ? "spellAccessFreeCast" : "spellSlot"),
      );
      assert.isDefined(act);
      const cast = castThroughReactions({
        session,
        subject: act.subject,
        reopen: (pending) =>
          mode === "live" ? pending : reopenedCast(pending),
        decide(responderId, state) {
          if (freeSpell === "shield") {
            const choices =
              battleFrontierInterruptDecisionForState(state)?.choices ?? [];
            expect(choices).toHaveLength(1);
            const [choice] = choices;
            assert.isDefined(choice);
            if (
              choice.kind !== "nestedProcedure" ||
              choice.subject.command !== "castTriggeredReactionSpell"
            )
              throw new Error("Expected Magic Initiate Shield.");
            expect(
              characterSpellInvocationRefForProcedureRefForTest(
                battleRuntimeSessionForTest({
                  state,
                  context: session.context,
                }),
                responderId,
                choice.subject.procedureRef,
              ),
            ).toMatchObject({ tag: "spellAccessFreeCast", spellId: "shield" });
          }
          return castReactionSpell(responderId, state);
        },
        answer(hole) {
          switch (hole.kind) {
            case "damageTypeChoice":
              return damageTypeChoiceFill(hole, "fire");
            case "targetChoice": {
              const fill = spellTargetFill(
                hole,
                CHROMATIC_ORB,
                wizardId,
                wizardId,
              );
              return {
                ...fill,
                spatialFacts:
                  fill.spatialFacts?.map((fact) =>
                    fact.kind === "spellTarget"
                      ? { ...fact, distanceFeet: movementFeet(0) }
                      : fact,
                  ) ?? [],
              };
            }
            case "attackRoll":
              return attackRollFill(hole, {
                naturalD20: 20,
                total: 20 + Number(hole.attackBonus),
              });
            case "rolledDice":
              return damageRollFillWithGroups(hole, [[1, 2, 3, 4, 5, 6]]);
          }
          throw new Error("Unexpected question: " + hole.kind);
        },
      });
      expect(cast.windows).toEqual(freeSpell !== null ? [wizardId] : []);
      expect(cast.outcome).toBe("settled");
      expect(cast.state.combatants.get(wizardId)).toMatchObject({
        hp: 19,
        reactionAvailable: freeSpell === null,
        origin: {
          spellcasting: { spellSlots: [{ spellLevel: 1, expended: 1 }] },
        },
      });
      if (freeSpell !== null) {
        const freeUse = session.context.characters
          .get(wizardId)
          ?.resourceOwnership.find(
            ({ purpose }) =>
              purpose.tag === "spellAccessFreeCast" &&
              purpose.spellId === freeSpell,
          );
        assert.isDefined(freeUse);
        expect(cast.state.combatants.get(wizardId)?.origin).toMatchObject({
          resources: [
            { resourcePoolRef: freeUse.resourcePoolRef, usesRemaining: 0 },
          ],
        });
      }
      expect(cast.state.currentTurnResources).toMatchObject({
        actionTakenThisTurn: true,
        spellSlotUsesThisTurn: [{ kind: "committed", combatantId: wizardId }],
      });
      const after = battleRuntimeSessionForTest({
        ...session,
        state: cast.state,
      });
      const end = discoverBattleActs(after).find(
        (act) =>
          act.subject.tag === "runtimeCommand" &&
          act.subject.command === "endTurn",
      );
      assert.isDefined(end);
      expect(
        settleBattleRuntimeTransaction({
          session: after,
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject: end.subject,
            fills: [],
          },
        }).tag,
      ).toBe("settled");
    },
  );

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

  test.each(["live", "restored", "restored Readied spell"])(
    "each hit offers Shield before damage and Hellish Rebuke before the next leap (%s)",
    (mode) => {
      const spells = ["shield", "hellish_rebuke"];
      const session = orbBattle({ wizardSpells: spells, allySpells: spells });
      const ids = [wizardId, allyId, guardId];
      const answer = orbAnswers(at(...ids));
      const trail: (readonly (string | number)[])[] = [];
      const cast = castThroughReactions({
        ...(mode === "restored Readied spell"
          ? readiedOrb(session, 2)
          : {
              session,
              subject: spellAct({
                session,
                spellId: CHROMATIC_ORB,
                slotLevel: 2,
              }).subject,
            }),
        reopen: (pending) =>
          mode === "live" ? pending : reopenedCast(pending),
        answer(hole) {
          const fill = answer(hole);
          if (fill.kind === "targetChoice") trail.push(["target", fill.value]);
          return fill;
        },
        decide(id, state) {
          const delta = ids.map(
            (who) => hitPoints(session.state, who) - hitPoints(state, who),
          );
          trail.push(["offer", id, ...delta]);
          return nobodyReacts(id);
        },
      });
      expect(trail).toEqual([
        ["target", wizardId],
        ["offer", wizardId, 0, 0, 0],
        ["offer", wizardId, 4, 0, 0],
        ["target", allyId],
        ["offer", allyId, 4, 0, 0],
        ["offer", allyId, 4, 4, 0],
        ["target", guardId],
        ["offer", guardId, 4, 4, 0],
        ["offer", guardId, 4, 4, 4],
      ]);
      expect(cast.outcome).toBe("settled");
      expect(
        ids.map(
          (id) => hitPoints(session.state, id) - hitPoints(cast.state, id),
        ),
      ).toEqual([4, 4, 4]);
    },
  );

  test.each(["live", "restored"])(
    "the orb leaps after Hellish Rebuke drops the caster (%s)",
    (mode) => {
      const session = orbBattle({
        wizardSpells: ["hellish_rebuke"],
        targetHp: 1,
      });
      const answer = orbAnswers(at(wizardId, allyId));
      const targets: [CombatantId, number][] = [];
      let current = session.state;
      const cast = castThroughReactions({
        session,
        subject: spellAct({ session, spellId: CHROMATIC_ORB, slotLevel: 1 })
          .subject,
        reopen(pending) {
          const next = mode === "restored" ? reopenedCast(pending) : pending;
          current = next.session.state;
          return next;
        },
        answer(hole) {
          const hp = hitPoints(current, attackerId);
          if (hole.kind === "attackRoll" && hp === 0) {
            expect(hole.rollMode).toBe("disadvantage");
            return attackRollFill(hole, {
              ...HIT,
              rollMode: "disadvantage",
              rolledD20s: { first: 10, second: 15 },
            });
          }
          const fill = answer(hole);
          if (fill.kind === "targetChoice") targets.push([fill.value, hp]);
          return fill;
        },
        decide: hellishRebukeAt(attackerId),
      });
      expect(targets).toEqual([
        [wizardId, 1],
        [allyId, 0],
      ]);
      expect(cast.outcome).toBe("settled");
      expect(hitPoints(cast.state, attackerId)).toBe(0);
      expect(cast.windows).toEqual([wizardId]);
      for (const id of [wizardId, allyId])
        expect(hitPoints(session.state, id) - hitPoints(cast.state, id)).toBe(
          HIT_DAMAGE,
        );
    },
  );

  test.each([
    ["restored", "declines"],
    ["live", "counters Rebuke"],
    ["restored", "counters Rebuke"],
    ["live", "fails to counter Rebuke"],
    ["restored", "fails to counter Rebuke"],
  ] as const)("%s Orb resumes when another mage %s", (mode, response) => {
    const declined = response === "declines";
    const countered = response === "counters Rebuke";
    const session = orbBattle({
      wizardSpells: ["hellish_rebuke"],
      allySpells: ["counterspell"],
      counterspell: true,
    });
    const subject = spellAct({
      session,
      spellId: CHROMATIC_ORB,
      slotLevel: 1,
    }).subject;
    const answer = orbAnswers(at(wizardId, allyId));
    const result = castThroughReactions({
      session,
      subject,
      reopen: mode === "restored" ? reopenedCast : (pending) => pending,
      decide(id, state) {
        // Only the ally can interrupt Rebuke. The Orb caster already owes a slot.
        expect([wizardId, allyId]).toContain(id);
        if (id === allyId && declined) return nobodyReacts(id);
        return castReactionSpell(id, state, (holes) => {
          const sight = holes.find(
            (hole) => hole.kind === "targetSpatialFacts",
          );
          if (!sight) {
            expect(id).toBe(allyId);
            return [];
          }
          assert("spellCastReactionRequests" in sight);
          return [
            {
              kind: "targetSpatialFacts",
              holeId: sight.holeId,
              spatialFacts: sight.spellCastReactionRequests.map(
                ({ requiresVisibleCaster: _requiresSight, ...request }) => ({
                  ...request,
                  reactorCanSeeCaster: request.reactorId !== guardId,
                }),
              ),
            },
          ];
        });
      },
      answer(hole) {
        if (hole.kind === "savingThrowOutcome" && hole.ability === "con")
          return savingThrowOutcomeFill(hole, [
            {
              targetId: wizardId,
              succeeded: !countered,
              naturalD20: countered ? 2 : 18,
            },
          ]);
        if (hole.kind === "savingThrowOutcome")
          return savingThrowOutcomeFill(hole, [
            { targetId: attackerId, succeeded: true, naturalD20: 18 },
          ]);
        if (
          hole.kind === "rolledDice" &&
          "sourceProcedureRef" in hole &&
          hole.sourceProcedureRef !== subject.procedureRef
        )
          return damageRollFillWithGroups(hole, [[1, 1]]);
        return answer(hole);
      },
    });
    expect(result.windows).toEqual([wizardId, allyId]);
    expect(result.outcome).toBe("settled");
    expect(
      hitPoints(session.state, attackerId) -
        hitPoints(result.state, attackerId),
    ).toBe(countered ? 0 : 1);
    for (const id of [wizardId, allyId]) {
      expect(hitPoints(session.state, id) - hitPoints(result.state, id)).toBe(
        HIT_DAMAGE,
      );
    }
    const spent = (id: CombatantId, level: number) => {
      const caster = result.state.combatants.get(id)?.origin;
      assert(caster?.kind === "character");
      return caster.spellcasting?.spellSlots.find(
        (slot) => slot.spellLevel === level,
      )?.expended;
    };
    expect(result.state.combatants.get(wizardId)?.reactionAvailable).toBe(
      false,
    );
    expect(result.state.combatants.get(allyId)?.reactionAvailable).toBe(
      declined,
    );
    expect(result.state.combatants.get(attackerId)?.reactionAvailable).toBe(
      true,
    );
    expect(spent(allyId, 3)).toBe(declined ? 0 : 1);
    expect(spent(wizardId, 1)).toBe(countered ? 0 : 1);
    expect(spent(attackerId, 3)).toBe(0);
    expect(spent(attackerId, 1)).toBe(1);
    expect(
      result.state.currentTurnResources.spellSlotUsesThisTurn.filter(
        (use) => use.combatantId === attackerId,
      ),
    ).toEqual([{ kind: "committed", combatantId: attackerId }]);
  });

  test("a batch cannot choose a leap before the damage Reaction", () => {
    const session = orbBattle({ wizardSpells: ["hellish_rebuke"] });
    const subject = spellAct({
      session,
      spellId: CHROMATIC_ORB,
      slotLevel: 1,
    }).subject;
    const answer = orbAnswers(at(wizardId, allyId));
    const answers: BattleFill[] = [];
    castThroughReactions({
      session,
      subject,
      decide: nobodyReacts,
      answer(hole) {
        const fill = answer(hole);
        answers.push(fill);
        return fill;
      },
    });
    const [type, first, attack, damage, leap] = answers;
    assert(
      type &&
        first &&
        attack &&
        damage?.kind === "rolledDice" &&
        leap?.kind === "targetChoice",
    );
    const pending = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [type, first, attack],
      },
    });
    assert(pending.tag === "needsHoles");
    const refused = settleBattleRuntimeTransaction({
      session: pending.resolution.session,
      transaction: pending.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [damage, leap] },
    });
    assert(refused.tag === "invalid" && refused.transaction !== null);
    expect(refused.resolution.envelope).toEqual(pending.resolution.envelope);
    const retry = settleBattleRuntimeTransaction({
      session: refused.resolution.session,
      transaction: refused.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [damage] },
    });
    assert(retry.tag === "needsHoles");
    expect(retry.resolution.envelope.frontier.kind).toBe("interruptDecision");
  });

  test.each(["live", "restored"])(
    "a Readied orb finishes the leap inside the casting it interrupted (%s)",
    (mode) => {
      const ready = readiedOrb(
        orbBattle({ wizardSpells: ["hellish_rebuke"] }),
        1,
        "spellCast",
      );
      const { session, release } = wizardTurnWithReadiedOrb(ready);
      const ray = spellAct({ session, spellId: rayOfFrostUnitId });
      const orb = orbAnswers(at(wizardId, allyId));
      const order: string[] = [];
      const result = castThroughReactions({
        session,
        subject: ray.subject,
        firstFills: [
          spellTargetFill(
            requireHole(ray.initialHoles, "targetChoice"),
            rayOfFrostUnitId,
            wizardId,
            guardId,
          ),
        ],
        reopen: (pending) =>
          mode === "live" ? pending : reopenedCast(pending),
        decide(id, state) {
          if (id !== attackerId) {
            // Ready paid last turn. Releasing the spell must not claim another slot.
            expect(
              state.currentTurnResources.spellSlotUsesThisTurn.map(
                (use) => use.combatantId,
              ),
            ).not.toContain(attackerId);
            order.push("Rebuke");
            return nobodyReacts(id);
          }
          return release;
        },
        answer(hole) {
          if (
            hole.kind === "rolledDice" &&
            "sourceProcedureRef" in hole &&
            hole.sourceProcedureRef === ray.subject.procedureRef
          )
            return damageRollFillWithGroups(hole, [[2]]);
          const fill = orb(hole);
          if (fill.kind === "targetChoice") order.push(fill.value);
          return fill;
        },
      });
      expect(order).toEqual([wizardId, "Rebuke", allyId]);
      expect(result.outcome).toBe("settled");
      expect(
        [wizardId, allyId, guardId].map(
          (id) => hitPoints(session.state, id) - hitPoints(result.state, id),
        ),
      ).toEqual([4, 4, 2]);
    },
  );

  test.each([
    ["the Grease caster", wizardId],
    ["another Wizard", allyId],
  ] as const)(
    "a Readied Orb targets %s after a failed save against Grease",
    (_, victim) => {
      const ready = readiedOrb(
        orbBattle({
          wizardSpells: ["grease", "shield"],
          allySpells: ["shield"],
        }),
        1,
        "saveFailed",
      );
      const { session, release } = wizardTurnWithReadiedOrb(ready);
      const grease = spellAct({ session, spellId: "grease", slotLevel: 1 });
      const save = requireHole(grease.initialHoles, "savingThrowOutcome");
      const orb = orbAnswers(at(victim));
      const protectedByShield = victim === allyId;
      const cast = castThroughReactions({
        session,
        subject: grease.subject,
        firstFills: [
          {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: {
              area: {
                kind: "persistentAreaSaveConditionArea",
                areaId: greaseAreaId,
                originAnchorId: wizardId,
                affectedTargetIds: [attackerId],
              },
              outcomes: [
                {
                  targetId: attackerId,
                  succeeded: false,
                  d20TestRoll: { tag: "single", naturalD20: DieRollResult(2) },
                },
              ],
            },
          },
        ],
        reopen: reopenedCast,
        decide(id, state) {
          if (id !== attackerId) {
            // Grease already uses its caster's slot for this turn.
            expect(id).toBe(allyId);
            return castReactionSpell(id, state);
          }
          return release;
        },
        answer(hole) {
          if (hole.kind === "attackRoll")
            return attackRollFill(hole, {
              naturalD20: 9,
              total: 9 + Number(hole.attackBonus),
            });
          if (hole.kind === "rolledDice")
            return damageRollFillWithGroups(hole, [[1, 2, 3]]);
          return orb(hole);
        },
      });
      expect(cast.outcome).toBe("settled");
      expect(cast.windows).toEqual(
        protectedByShield ? [attackerId, allyId] : [attackerId],
      );
      expect(
        hitPoints(session.state, victim) - hitPoints(cast.state, victim),
      ).toBe(protectedByShield ? 0 : 6);
      expect(cast.state.currentTurnResources.actionTakenThisTurn).toBe(true);
      expect(cast.state.currentTurnResources.spellSlotUsesThisTurn).toEqual(
        (protectedByShield ? [allyId, wizardId] : [wizardId]).map(
          (combatantId) => ({ kind: "committed", combatantId }),
        ),
      );
      expect(cast.state.combatants.get(wizardId)).toMatchObject({
        reactionAvailable: true,
        origin: {
          spellcasting: { spellSlots: [{ spellLevel: 1, expended: 1 }] },
        },
        activeEffects: expect.arrayContaining([
          expect.objectContaining({
            kind: "persistentAreaSaveCondition",
            areaId: greaseAreaId,
          }),
        ]),
      });
      expect(cast.state.combatants.get(allyId)).toMatchObject({
        reactionAvailable: !protectedByShield,
        origin: {
          spellcasting: {
            spellSlots: [
              { spellLevel: 1, expended: protectedByShield ? 1 : 0 },
            ],
          },
        },
      });
      expect(cast.state.combatants.get(attackerId)).toMatchObject({
        reactionAvailable: false,
        origin: {
          spellcasting: {
            spellSlots: [
              { spellLevel: 1, expended: 1 },
              { spellLevel: 2, expended: 0 },
            ],
          },
        },
      });
    },
  );

  test("a target unable to see the caster gets no Rebuke, but the next one can respond", () => {
    const session = orbBattle({
      wizardSpells: ["hellish_rebuke"],
      allySpells: ["hellish_rebuke"],
    });
    expect(
      castOrb({
        session,
        chain: [{ target: wizardId, seesCaster: false }, { target: allyId }],
        decide: nobodyReacts,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [allyId],
      damage: { wizard: 4, ally: 4, guard: 0 },
    });
  });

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
        decide: castReactionSpell,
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
      expect(
        castOrb({
          ...readiedOrb(orbBattle(spells), 1),
          chain: at(wizardId, allyId),
          decide: nobodyReacts,
        }),
      ).toEqual({
        outcome: "settled",
        windows: [reactor],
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

  test.each([
    "no pending slot",
    "empty dice",
    "unmatched dice",
    "a different victim",
    "a different damage amount",
  ])("refuses to resume a damage Reaction with %s", (change) => {
    const archives: SavedCast[] = [];
    castOrb({
      session: orbBattle({ wizardSpells: ["hellish_rebuke"] }),
      chain: at(wizardId, allyId),
      reopen(pending) {
        archives.push(savedCast(pending));
        return pending;
      },
      decide: nobodyReacts,
    });
    const archive = archives.find(
      ({ sessions }) => openWindowProgress(sessions).length > 0,
    );
    if (!archive) throw new Error("Expected the damage Reaction.");
    const pending = archive.sessions.find(({ state }) =>
      state.interruptStack.some(
        (frame) => frame.kind === "interruptCheckpoint",
      ),
    );
    assert.isDefined(pending);
    const entry = pending.state.interruptStack.find(
      (frame) => frame.kind === "interruptCheckpoint",
    );
    if (
      entry?.kind !== "interruptCheckpoint" ||
      entry.frame.continuation.kind !== "replay"
    )
      throw new Error("Expected the interrupted orb.");
    const roll = entry.frame.continuation.fills.find(
      (fill) => fill.kind === "rolledDice",
    );
    assert.isDefined(roll);
    switch (change) {
      case "no pending slot":
        expect(
          pending.state.currentTurnResources.spellSlotUsesThisTurn,
        ).toContainEqual({ kind: "pending", combatantId: attackerId });
        Object.assign(pending.state.currentTurnResources, {
          spellSlotUsesThisTurn: [],
        });
        break;
      case "empty dice":
        Object.assign(roll, { value: [] });
        break;
      case "unmatched dice":
        Object.assign(roll, { value: [{ results: [1, 2, 3] }] });
        break;
      case "a different victim":
        Object.assign(entry.frame, { damagedId: allyId });
        break;
      case "a different damage amount":
        Object.assign(entry.frame, { damageAmount: 12 });
        break;
    }
    expect(restoreBattleRuntimeContinuation(archive)).toHaveProperty("failure");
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
