// .references/srd-5.2.1/rules-glossary.md:1208, Ready: "When you Ready a spell,
// you cast it as normal (expending any resources used to cast it) but hold its
// energy, which you release with your Reaction when the trigger occurs." The
// released spell makes the attack roll that the same spell makes on its caster's
// own turn, so its hit opens the same Reactions:
// spells.md:4909, Shield: "Reaction, which you take when you are hit by an attack
// roll"; classes.md:1735, Cutting Words: "When a creature that you can see within
// 60 feet of yourself makes a damage roll or succeeds on an ability check or
// attack roll, you can take a Reaction".
// Each battle is also saved and opened again before each answer.
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  reactionModifierChoice,
  requireResolved,
  resolveReadySpellForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  castReactionSpell,
  castThroughReactions,
  nobodyReacts,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  rayOfFrostUnitId,
  spellCasterId as casterId,
  spellTargetId as strikerId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const allyId = combatantId("released-spell-ally");
const HIT_POINTS = 60;
/** Hits the Armor Class of 10, but not once a Reaction moves either by 3. */
const HIT = { total: 12, naturalD20: 9 } as const;
const DIE = DieRollResult(3);
/** The three dice of the orb differ, so it doesn't leap. */
const ORB_DICE = [1, 2, 3].map(DieRollResult);

type Trigger = Parameters<typeof resolveReadySpellForTest>[0]["trigger"];
type Reactor = Partial<Parameters<typeof spellBattle>[0]>;

const cuttingWords = cuttingWordsAttackOnlyUnit();
const REACTORS: {
  readonly [name in "Shield" | "Cutting Words"]: {
    readonly has: Reactor;
    readonly takes: (
      responderId: CombatantId,
      state: BattleState,
    ) => BattleInterruptDecision;
  };
} = {
  Shield: {
    has: {
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord(rayOfFrostUnitId)],
        preparedSpells: [spellRecord("shield")],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
    },
    takes: castReactionSpell,
  },
  "Cutting Words": {
    has: {
      targetSpellcasting: wizardSpellcasting({
        cantrips: [spellRecord(rayOfFrostUnitId)],
        preparedSpells: [],
      }),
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
    },
    takes: (responderId, state) => {
      const choice = reactionModifierChoice(
        battleFrontierInterruptDecisionForState(state)?.choices ?? [],
        cuttingWords.id,
        "attackRollReduction",
      );
      return {
        kind: "resolve",
        responderId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: choice.modifier.procedureRef,
          modifierKind: choice.modifier.kind,
          fills: choice.initialHoles.map((hole) =>
            damageRollFillWithGroups(hole, [[DIE]]),
          ),
        },
      };
    },
  },
};

/** What the spell deals on its dice, and the slot it is cast with. */
const SPELLS = {
  ray_of_frost: { damage: 3 },
  guiding_bolt: { damage: 4 * 3, slotLevel: 1 },
  chromatic_orb: { damage: 1 + 2 + 3, slotLevel: 1 },
} as const;
type Spell = keyof typeof SPELLS;

/** The striker's turn, after the caster readied the spell for this trigger. */
function readiedBattle(
  spellId: Spell,
  trigger: Trigger,
  reactor: Reactor,
): BattleRuntimeSession {
  const session = spellBattle({
    cantrips: [spellRecord(rayOfFrostUnitId)],
    preparedSpells: [spellRecord("guiding_bolt"), spellRecord("chromatic_orb")],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    casterHp: HIT_POINTS,
    casterMaxHp: HIT_POINTS,
    targetHp: HIT_POINTS,
    targetMaxHp: HIT_POINTS,
    extraTargetIds: [allyId],
    extraTargetHp: HIT_POINTS,
    extraTargetMaxHp: HIT_POINTS,
    ...reactor,
  });
  const { subject } = spellAct({ session, spellId, ...SPELLS[spellId] });
  const readied = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: casterId,
      procedureRef: subject.procedureRef,
      trigger,
    }),
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: requireResolved(endTurn({ state: readied.state, actorId: casterId }))
      .state,
  });
}

/** The striker attacks the ally, and the released spell attacks the striker. */
const answersFor =
  (spellId: Spell) =>
  (hole: BattleHole): BattleFill => {
    if (hole.kind === "targetChoice") {
      const released =
        hole.spellTargetSpatialFactRequest?.casterId === casterId;
      return spellTargetFill(
        hole,
        released ? spellId : rayOfFrostUnitId,
        released ? casterId : strikerId,
        released ? strikerId : allyId,
      );
    }
    if (hole.kind === "attackRoll") return attackRollFill(hole, HIT);
    if (hole.kind === "damageTypeChoice")
      return damageTypeChoiceFill(hole, "fire");
    if (hole.kind === "rolledDice") {
      const dice = Number(/(\d+)d/.exec(hole.label)?.[1]);
      return damageRollFillWithGroups(hole, [
        hole.label.includes("3d8")
          ? ORB_DICE
          : Array.from({ length: dice }, () => DIE),
      ]);
    }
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

const releaseOf = (state: BattleState) =>
  battleFrontierInterruptDecisionForState(state)?.choices.flatMap((choice) =>
    choice.kind === "nestedProcedure" &&
    choice.subject.command === "releaseReadiedSpell"
      ? [choice.subject]
      : [],
  )[0];

const lost = (state: BattleState, id: CombatantId) =>
  HIT_POINTS - Number(state.combatants.get(id)?.hp);
const hasReaction = (state: BattleState, id: CombatantId) =>
  state.combatants.get(id)?.reactionAvailable;

/** Plays the striker's attack on the ally, and the release that it sets off. */
function releases({
  spellId,
  trigger,
  reactor,
  decide,
  saved,
}: {
  readonly spellId: Spell;
  readonly trigger: Trigger;
  readonly reactor: Reactor;
  readonly decide: (
    responderId: CombatantId,
    state: BattleState,
  ) => BattleInterruptDecision;
  readonly saved: boolean;
}) {
  const session = readiedBattle(spellId, trigger, reactor);
  const { subject } = spellAct({ session, spellId: rayOfFrostUnitId });
  const played = castThroughReactions({
    session,
    subject,
    answer: answersFor(spellId),
    decide: (responderId, state) => {
      const release = releaseOf(state);
      // Nobody reacts to the striker's own hit before it sets the release off.
      if (release === undefined && hasReaction(state, casterId))
        return nobodyReacts(responderId);
      if (release === undefined) return decide(responderId, state);
      return {
        kind: "resolve",
        responderId: casterId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: release.procedureRef,
          fills: [],
        },
      };
    },
    ...(saved ? { reopen: reopenedCast } : {}),
  });
  expect(played.outcome).toBe("settled");
  expect(played.state.interruptStack).toEqual([]);
  expect(played.state.readiedSpells.has(casterId)).toBe(false);
  expect(hasReaction(played.state, casterId)).toBe(false);
  // The attack that set the release off goes on to its own damage.
  expect(lost(played.state, allyId)).toBe(3);
  return played;
}

const HOSTS = [
  ["in one sitting", false],
  ["saved and opened again before each answer", true],
] as const;
const TRIGGERS: readonly Trigger[] = ["attackHit", "afterDamage"];

describe.each(HOSTS)("the hit of a released spell, %s", (_host, saved) => {
  describe.each(
    Object.entries(REACTORS).flatMap(([name, reactor]) =>
      TRIGGERS.flatMap((trigger) =>
        (["ray_of_frost", "guiding_bolt", "chromatic_orb"] as const).map(
          (spellId) => ({ name, reactor, trigger, spellId }),
        ),
      ),
    ),
  )(
    "of $spellId readied for $trigger",
    ({ name, reactor, trigger, spellId }) => {
      const played = (decide: Parameters<typeof releases>[0]["decide"]) =>
        releases({ spellId, trigger, reactor: reactor.has, decide, saved });

      it(`misses once ${name} is taken`, () => {
        const { state, windows } = played(reactor.takes);
        expect(windows.slice(-2)).toEqual([casterId, strikerId]);
        expect(lost(state, strikerId)).toBe(0);
        expect(hasReaction(state, strikerId)).toBe(false);
      });

      it(`deals its damage when ${name} is declined`, () => {
        const { state } = played(nobodyReacts);
        expect(lost(state, strikerId)).toBe(SPELLS[spellId].damage);
        expect(hasReaction(state, strikerId)).toBe(true);
      });
    },
  );
});
