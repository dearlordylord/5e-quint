// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-save-gated-shape-shift
// A Reaction ends the form that Polymorph gave between the Beast's hit and its
// damage. The attack goes on (ASSUMPTIONS.md A190), and its creature is itself
// again. The battle is saved and loaded at every question.
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp, movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import {
  type Act,
  allyId,
  type Answers,
  attackerId,
  played,
  secondTargetId,
  targetId,
} from "./action-after-reaction.test-support.ts";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  concentrationSavingThrowFill,
  movementFill,
  readyDeclarationFillForTest,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveReadySpellForTest,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { turnEnded } from "./gaseous-form.test-support.ts";
import {
  type BattleState,
  type CombatantId,
  discoverBattleActs,
} from "./index.ts";
import {
  creatureOf,
  formOf,
  POLYMORPH,
  polymorphed,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const HIT_POINTS = 200;
const polymorpherId = secondTargetId;
const POLAR_BEAR = "stat_block_polar_bear";
/** Its Tentacles grapple the creature that they hit. */
const OCTOPUS = "stat_block_giant_octopus";

const statBlock = (id: string) =>
  assertStatBlockForTest(statBlockCatalog, statBlockId(id));

const CREATURES = {
  character: () =>
    characterSeed({
      combatantId: attackerId,
      currentHp: HIT_POINTS,
      maxHp: HIT_POINTS,
      classLevels: [{ className: "fighter", level: 5 }],
      initiative: 20,
    }),
  monster: () =>
    statBlockCreatureInit({
      combatantId: attackerId,
      statBlock: statBlock("stat_block_ogre"),
      initiative: 20,
    }),
} as const;

/** The creature is the Beast on its turn, and an ally holds a ray for a hit. */
function beastsTurn(
  creature: keyof typeof CREATURES,
  form: string,
): BattleRuntimeSession {
  const tough = { currentHp: HIT_POINTS, maxHp: HIT_POINTS, attack: null };
  const session = startBattleSessionRight({
    battleId: battleId("polymorph-form-ended-by-reaction"),
    combatants: [
      characterSeed({
        ...tough,
        combatantId: polymorpherId,
        classLevels: [{ className: "wizard", level: 7 }],
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord(POLYMORPH)],
            spellSlots: [{ spellLevel: 4, count: 1 }],
          }),
          shapeShiftStatBlocks: [statBlock(form)],
        },
        initiative: 40,
      }),
      characterSeed({
        ...tough,
        combatantId: allyId,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [],
        }),
        initiative: 30,
      }),
      CREATURES[creature](),
      characterSeed({ ...tough, combatantId: targetId, initiative: 10 }),
    ],
  });
  const beast = turnEnded(
    polymorphed(session, form, attackerId, polymorpherId),
  );
  const { state } = requireResolved(
    resolveReadySpellForTest({
      state: beast.state,
      actorId: allyId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        beast,
        allyId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      trigger: "attackHit",
    }),
  );
  return turnEnded(battleRuntimeSessionWithState(beast, state));
}

/** With one Temporary Hit Point left of those that came with the form. */
function almostOutOfForm(state: BattleState): BattleState {
  const beast = creatureOf({ state }, attackerId);
  if (beast.trueForm === undefined) throw new Error("Expected a Beast.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(attackerId, {
      ...beast,
      tempHp: Hp(1),
      trueForm: { ...beast.trueForm, formTemporaryHitPoints: Hp(1) },
    }),
  };
}

const takes =
  (action: "attack" | "multiattack"): Act =>
  (session) => {
    const act = discoverBattleActs(session).find(
      ({ subject }) => subject.tag === "action" && subject.action === action,
    );
    if (act === undefined) throw new Error(`Expected to ${action}.`);
    return act.subject;
  };

/** Every attack hits, and the caster loses the Concentration that is asked for. */
const answersWithRayAt = (rayAt: CombatantId, own?: Answers["own"]) =>
  ({
    total: 30,
    own: (question) => {
      if (question.kind === "concentrationSavingThrow")
        return concentrationSavingThrowFill(question, false);
      return question.kind === "targetChoice" &&
        question.spellTargetSpatialFactRequest !== undefined
        ? spellTargetFill(question, "", allyId, rayAt)
        : own?.(question);
    },
  }) satisfies Answers;

const ENDS = [
  { ends: "loses its last Temporary Hit Point", rayAt: attackerId },
  { ends: "is out of its caster's Concentration", rayAt: polymorpherId },
] as const;
const ATTACKS = [
  { attack: "a single attack", before: [] },
  {
    attack: "the first attack of its Multiattack",
    before: [takes("multiattack")],
  },
  {
    attack: "the last attack of its Multiattack",
    before: [takes("multiattack"), takes("attack")],
  },
] as const;

describe("a Beast that a Reaction to its hit turns back", () => {
  test.each(
    (["character", "monster"] as const).flatMap((creature) =>
      ATTACKS.flatMap((attack) =>
        ENDS.map((end) => ({ creature, ...attack, ...end })),
      ),
    ),
  )(
    "finishes $attack when a $creature $ends",
    ({ creature, before, rayAt }) => {
      const answers = answersWithRayAt(rayAt);
      const start = beastsTurn(creature, POLAR_BEAR);
      const playedFrom = (
        state: BattleState,
        acts: readonly Act[],
        reactions: "taken" | "declined",
      ) =>
        played({
          session: battleRuntimeSessionWithState(start, state),
          acts,
          answers,
          reactions,
          savedAtQuestions: true,
        }).end;
      const weak = almostOutOfForm(start.state);
      const ready = playedFrom(weak, before, "declined");
      const hitPoints = (state: BattleState) =>
        Number(creatureOf({ state }, targetId).hp);

      const unreacted = playedFrom(ready, [takes("attack")], "declined");
      const end = playedFrom(ready, [takes("attack")], "taken");

      expect(formOf({ state: unreacted }, attackerId)).toBe(POLAR_BEAR);
      expect(hitPoints(end)).toBeLessThan(hitPoints(ready));
      expect(hitPoints(end)).toBe(hitPoints(unreacted));
      expect(creatureOf({ state: end }, attackerId)).toMatchObject({
        origin: creatureOf(start, attackerId).trueForm?.origin,
        tempHp: 0,
      });
      expect(creatureOf({ state: end }, attackerId).trueForm).toBeUndefined();
      // The attack has taken its action, and the Beast's other attacks are gone.
      expect(end.currentTurnResources.actionResources).toEqual([]);
      expect(end.interruptStack).toEqual([]);
      const later = untilTurnOf(
        battleRuntimeSessionWithState(start, end),
        attackerId,
      );
      expect(currentActorId(later.state)).toBe(attackerId);
      expect(() => takes("attack")(later)).not.toThrow();
    },
  );

  const endWith = (
    session: BattleRuntimeSession,
    act: Act,
    reactions: "taken" | "declined",
    own?: Answers["own"],
  ) =>
    played({
      session: battleRuntimeSessionWithState(
        session,
        almostOutOfForm(session.state),
      ),
      acts: [act],
      answers: answersWithRayAt(attackerId, own),
      reactions,
      savedAtQuestions: true,
    }).end;

  test("deals the damage of a hit that grapples, but holds nobody with the Beast's body", () => {
    const session = beastsTurn("character", OCTOPUS);
    const unreacted = endWith(session, takes("attack"), "declined");
    const end = endWith(session, takes("attack"), "taken");
    expect(unreacted.grapples).toHaveLength(1);
    expect(end.grapples).toEqual([]);
    expect(Number(creatureOf({ state: end }, targetId).hp)).toBe(
      Number(creatureOf({ state: unreacted }, targetId).hp),
    );
    expect(formOf({ state: end }, attackerId)).toBeNull();
  });

  test.each(
    (["character", "monster"] as const).flatMap((creature) =>
      ENDS.map((end) => ({ creature, ...end })),
    ),
  )(
    "finishes its released Readied attack when a $creature $ends",
    ({ creature, rayAt }) => {
      const start = beastsTurn(creature, POLAR_BEAR);
      const [rend] = attackActionOptionsForActor(start.state, attackerId);
      if (rend === undefined) throw new Error("Expected the Bear's Rend.");
      const own: Answers["own"] = (question) => {
        if (question.kind !== "readyDeclaration") return undefined;
        const response = question.responseChoices.find(
          (choice) =>
            choice.kind === "attack" &&
            choice.selection.procedureRef === rend.procedureRef,
        );
        if (response === undefined) throw new Error("Expected to ready Rend.");
        return readyDeclarationFillForTest(
          question,
          "the creature signals",
          response,
        );
      };
      const releasedAfter = (declines?: CombatantId) =>
        played({
          session: battleRuntimeSessionWithState(
            start,
            almostOutOfForm(start.state),
          ),
          acts: [
            () => ({ tag: "action", actorId: attackerId, action: "ready" }),
            () => ({
              tag: "runtimeCommand",
              actorId: attackerId,
              command: "endTurn",
            }),
            () => ({
              tag: "runtimeCommand",
              actorId: targetId,
              command: "reportReadyTrigger",
              readiedActorId: attackerId,
            }),
          ],
          answers: answersWithRayAt(rayAt, own),
          reactions: "taken",
          declines,
          savedAtQuestions: true,
        });

      const unreacted = releasedAfter(allyId);
      const { end, offered } = releasedAfter();

      expect(offered).toEqual([attackerId, allyId]);
      expect(formOf({ state: unreacted.end }, attackerId)).toBe(POLAR_BEAR);
      const hitPoints = (state: BattleState) =>
        Number(creatureOf({ state }, targetId).hp);
      expect(hitPoints(end)).toBeLessThan(HIT_POINTS);
      expect(hitPoints(end)).toBe(hitPoints(unreacted.end));
      expect(formOf({ state: end }, attackerId)).not.toBe(POLAR_BEAR);
      expect(creatureOf({ state: end }, attackerId)).toMatchObject({
        origin: creatureOf(start, attackerId).trueForm?.origin,
        tempHp: 0,
      });
      expect(creatureOf({ state: end }, attackerId).trueForm).toBeUndefined();
      expect(end.readiedResponses.has(attackerId)).toBe(false);
      expect(end.interruptStack).toEqual([]);
      const later = untilTurnOf(
        battleRuntimeSessionWithState(start, end),
        attackerId,
      );
      expect(currentActorId(later.state)).toBe(attackerId);
      expect(() => takes("attack")(later)).not.toThrow();
    },
  );

  test("finishes its Opportunity Attack", () => {
    const session = turnEnded(beastsTurn("character", POLAR_BEAR));
    const [rend] = attackActionOptionsForActor(session.state, attackerId);
    if (rend === undefined) throw new Error("Expected the Bear's Rend.");
    const walks: Act = () => ({
      tag: "runtimeCommand",
      actorId: targetId,
      command: "move",
    });
    const own: Answers["own"] = (question) =>
      question.kind === "movement"
        ? movementFill(question, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: attackerId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForOption(rend),
              },
            ],
          })
        : undefined;
    const unreacted = endWith(session, walks, "declined", own);
    const end = endWith(session, walks, "taken", own);
    const hitPoints = Number(creatureOf({ state: end }, targetId).hp);
    expect(hitPoints).toBeLessThan(HIT_POINTS);
    expect(hitPoints).toBe(
      Number(creatureOf({ state: unreacted }, targetId).hp),
    );
    expect(formOf({ state: end }, attackerId)).toBeNull();
    expect(end.interruptStack).toEqual([]);
  });
});
