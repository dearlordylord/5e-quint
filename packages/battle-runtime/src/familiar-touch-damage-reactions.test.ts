// .references/srd-5.2.1/spells.md:2293, Find Familiar: "when you cast a spell
// with a range of touch, your familiar can deliver the touch." The caster still
// casts the spell, so a creature that it damages can react to the caster.
// spells.md:3129, Hellish Rebuke: "Reaction, which you take in response to
// taking damage from a creature that you can see within 60 feet of yourself".
// classes.md:1735, Cutting Words: "roll your Bardic Inspiration die, and subtract
// the number rolled from the creature's roll".
// Whatever Reaction comes in the middle, the battle goes back to the delivery,
// also when it is saved and opened again before each answer.
import { statBlockId } from "@dnd/shared/game-facts";
import { DieRollResult, Hp } from "@dnd/shared/types";
import { spawnedCompanionFormEligibilityForSpell } from "@dnd/surface/surface/find-familiar-forms";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  reactionModifierChoice,
  requireResolved,
  resolveBattleSubject,
  withBardicInspirationDie,
} from "./battle-runtime.test-support.ts";
import { spawnedCompanionCurrentHitPoints } from "./companion-lifecycle-execution.ts";
import { admitCompanionToBattleRuntime } from "./companion-presentation.ts";
import {
  combatantId,
  initiativeScore,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  castReactionSpell,
  castThroughReactions,
  nobodyReacts,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  savingThrowOutcomeFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const familiarId = combatantId("familiar");
const HIT_POINTS = 60;
/** The target wears no armor. */
const ARMOR_CLASS = 10;
const DIE = DieRollResult(3);

type Reactor = Partial<Parameters<typeof spellBattle>[0]>;

/** The caster's turn, with its cat, and a target that can react. */
function deliveryBattle(reactor: Reactor): BattleRuntimeSession {
  const findFamiliar = spellRecord("find_familiar");
  const eligibility = spawnedCompanionFormEligibilityForSpell(findFamiliar);
  const currentHp = spawnedCompanionCurrentHitPoints(Hp(2));
  const statBlocks = buildStatBlockCatalog({
    collections: [srdStatBlockCollection],
  });
  if (
    eligibility === null ||
    statBlocks.tag !== "ok" ||
    typeof currentHp === "string"
  )
    throw new Error("Expected Find Familiar's forms and a familiar alive.");
  return Result.getOrThrow(
    admitCompanionToBattleRuntime({
      session: spellBattle({
        cantrips: [spellRecord("chill_touch")],
        preparedSpells: [
          findFamiliar,
          spellRecord("inflict_wounds"),
          spellRecord("sanctuary"),
        ],
        casterHp: HIT_POINTS,
        casterMaxHp: HIT_POINTS,
        targetHp: HIT_POINTS,
        targetMaxHp: HIT_POINTS,
        ...reactor,
      }),
      ownerId: spellCasterId,
      companionId: familiarId,
      identity: {
        tag: "retainedBetweenBattles",
        durableCompanionId: "durable:cat",
      },
      protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
      catalog: statBlocks.catalog,
      formEligibility: { formAccess: "spawnedCompanion", eligibility },
      manifestation: {
        tag: "embodiedOutsideBattle",
        storedForm: {
          formAccess: "spawnedCompanion",
          formSelection: { tag: "normalNamedForm", formId: "cat" },
          resolvedStatBlockId: statBlockId("stat_block_cat"),
        },
        creatureTypeOverride: "fey",
        hitPoints: { currentHp, tempHp: Hp(0) },
        ammunitionStocks: [],
        initiative: initiativeScore(1),
        placement: { kind: "unoccupiedSpaceWithinSpellRange" },
      },
    }),
  );
}

function touchesTarget(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
): BattleFill {
  const request = hole.targetSpatialFactRequest;
  if (request?.kind !== "spawnedCompanionTouchSpellTarget")
    throw new Error("Expected the question about the familiar's touch.");
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: spellTargetId,
    spatialFacts: [
      { ...request, targetId: spellTargetId },
      ...(hole.damageTakenReactionRequests ?? []).map(
        ({ requiresVisibleSource: _asked, ...fact }) => ({
          ...fact,
          reactorCanSeeSource: true,
        }),
      ),
    ],
  };
}

/** Every attack roll comes to `total`, every save fails, every die is a 3. */
const answersWith =
  (total: number) =>
  (hole: BattleHole): BattleFill => {
    if (hole.kind === "spawnedCompanionConnection")
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: { withinRange: true },
      };
    if (hole.kind === "targetChoice") return touchesTarget(hole);
    if (hole.kind === "attackRoll")
      return attackRollFill(hole, { total, naturalD20: 10 });
    if (hole.kind === "targetingSaveInterdictionOutcome")
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: {
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(4) },
          ...(hole.bardicInspirationDice === undefined
            ? {}
            : {
                d20TestAddedDice: [
                  {
                    kind: "addDie",
                    effectKind: "bardic_inspiration_die",
                    dieRoll: DieRollResult(6),
                    succeeded: true,
                  },
                ] as const,
              }),
        },
      };
    if (hole.kind === "savingThrowOutcome")
      return savingThrowOutcomeFill(hole, [
        {
          targetId: rebukes(hole) ? spellCasterId : spellTargetId,
          succeeded: false,
        },
      ]);
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(hole, [
        Array.from({ length: diceOf(hole) }, () => DIE),
      ]);
    throw new Error(`Nobody answers ${hole.kind}.`);
  };

/** How many dice the question for a spell's damage names, such as "2d10". */
const diceOf = ({ label }: { readonly label: string }) =>
  Number(/(\d+)d10/.exec(label)?.[1]);

/** Hellish Rebuke's save is Dexterity, Inflict Wounds's is Constitution. */
const rebukes = (
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
) => hole.ability === "dex";

const hitPointsOf = (state: BattleState, id: CombatantId) =>
  Number(state.combatants.get(id)?.hp);
const hasReaction = (state: BattleState, id: CombatantId) =>
  state.combatants.get(id)?.reactionAvailable;

/** Plays the delivery of this spell to its end, the way a host does. */
function delivers(
  spell: string,
  reactor: Reactor | BattleRuntimeSession,
  decide: (
    responderId: CombatantId,
    state: BattleState,
  ) => BattleInterruptDecision,
  saved: boolean,
  total = 25,
) {
  const session = "state" in reactor ? reactor : deliveryBattle(reactor);
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "spawnedCompanionTouchSpellProxy" &&
      battleActSpellPresentation(candidate)?.invocation.spellId === spell,
  );
  if (act === undefined)
    throw new Error(`The familiar can't deliver ${spell}.`);
  const played = castThroughReactions({
    session,
    subject: act.subject,
    answer: answersWith(total),
    decide,
    ...(saved ? { reopen: reopenedCast } : {}),
  });
  expect(played.outcome).toBe("settled");
  expect(played.state.interruptStack).toEqual([]);
  expect(hasReaction(played.state, familiarId)).toBe(false);
  return played;
}

/** The caster holds a Bardic Inspiration die and has warded the target. */
function wardedBattle(reactor: Reactor): BattleRuntimeSession {
  const session = deliveryBattle(reactor);
  const { subject, initialHoles } = bonusSpellAct({
    session,
    spellId: "sanctuary",
  });
  const warded = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        spellTargetListFillForTest(
          requireHole(initialHoles, "spellTargetList"),
          spellCasterId,
          spellTargetId,
        ),
      ],
    }),
  ).state;
  return battleRuntimeSessionForTest({
    ...session,
    state: withBardicInspirationDie(warded, spellCasterId),
  });
}

const HOSTS = [
  ["in one sitting", false],
  ["saved and opened again before each answer", true],
] as const;

describe.each(HOSTS)("a familiar's Touch spell, %s", (_host, saved) => {
  describe.each([
    ["chill_touch", 3],
    ["inflict_wounds", 2 * 3],
  ] as const)(
    "whose damage (%s) a creature can answer with Hellish Rebuke",
    (spell, damage) => {
      const warlock = { targetPreparedSpells: [spellRecord("hellish_rebuke")] };

      it("goes on after the Rebuke", () => {
        const { state, windows } = delivers(
          spell,
          warlock,
          castReactionSpell,
          saved,
        );
        expect(windows).toEqual([spellTargetId]);
        expect(hitPointsOf(state, spellTargetId)).toBe(HIT_POINTS - damage);
        expect(hitPointsOf(state, spellCasterId)).toBe(HIT_POINTS - 6);
        expect(hasReaction(state, spellTargetId)).toBe(false);
      });

      it("goes on when the creature declines", () => {
        const { state, windows } = delivers(
          spell,
          warlock,
          nobodyReacts,
          saved,
        );
        expect(windows).toEqual([spellTargetId]);
        expect(hitPointsOf(state, spellTargetId)).toBe(HIT_POINTS - damage);
        expect(hitPointsOf(state, spellCasterId)).toBe(HIT_POINTS);
        expect(hasReaction(state, spellTargetId)).toBe(true);
      });
    },
  );

  it("remembers the Reaction that lowered its attack roll", () => {
    const unit = cuttingWordsAttackOnlyUnit();
    const bard: Reactor = {
      targetClassLevels: [{ className: "bard", level: 3 }],
      targetResources: [cuttingWordsResource({ unit })],
      targetUnitRefs: [
        { unit, supportProfiles: ["reactionRollOrDamageReduction"] },
      ],
    };
    const { state } = delivers(
      "chill_touch",
      bard,
      (responderId, pending) => {
        const choice = reactionModifierChoice(
          battleFrontierInterruptDecisionForState(pending)?.choices ?? [],
          unit.id,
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
      saved,
      ARMOR_CLASS,
    );
    // The roll met the Armor Class; 3 less misses, and a miss deals nothing.
    expect(hitPointsOf(state, spellTargetId)).toBe(HIT_POINTS);
  });

  // spells.md:4709, Sanctuary: "any creature who targets the warded creature with
  // an attack roll or a damaging spell must succeed on a Wisdom saving throw".
  // classes.md:858: "A Bardic Inspiration die is expended when it's rolled."
  it.each([
    ["taken", castReactionSpell, 0],
    ["declined", nobodyReacts, 3],
  ] as const)(
    "remembers the die that beat the ward when Shield is %s",
    (_shield, decide, damage) => {
      const { state, windows } = delivers(
        "chill_touch",
        wardedBattle({ targetPreparedSpells: [spellRecord("shield")] }),
        decide,
        saved,
        12,
      );
      expect(windows).toEqual([spellTargetId]);
      expect(hitPointsOf(state, spellTargetId)).toBe(HIT_POINTS - damage);
      expect(
        state.combatants
          .get(spellCasterId)
          ?.activeEffects.some(({ kind }) => kind === "bardicInspirationDie"),
      ).toBe(false);
    },
  );
});
