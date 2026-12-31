// spells.md:2993, Guiding Bolt: "the next attack roll made against it before the end
// of your next turn has Advantage." The next roll spends that Advantage as it is
// made. So a roll whose hit is reacted to spends what was there when it was made,
// once, and leaves what a Reaction to its hit gives.
// feats.md:119, Peerless Aim: "When you miss with an attack roll, you can hit
// instead." That is chosen with the roll too, and Cutting Words comes after it.
// The battle is saved and opened again before each answer.
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  elapsedTimeTicks,
  endTurn,
  reactionModifierChoice,
  requireResolved,
  resolveReadySpellForTest,
  supportedBattleUnitRef,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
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
import {
  boonOfCombatProwessUnitId,
  spellCasterId as attackerId,
  spellTargetId as bardId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackTargetFill,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const targetId = combatantId("target");
const HIT_POINTS = 60;
const HIT = { total: 12, naturalD20: 9 } as const;
const MISS = { total: 3, naturalD20: 2 } as const;
const cuttingWords = cuttingWordsAttackOnlyUnit();

const ATTACKS = [
  "a released Fire Bolt",
  "an own Fire Bolt",
  "an own Scorching Ray",
  "a Longsword",
] as const;
type Attack = (typeof ATTACKS)[number];
type Reaction = "nobody" | "Shield" | "Cutting Words" | "Guiding Bolt";

const spellOf = (attack: Attack) =>
  attack === "an own Scorching Ray" ? "scorching_ray" : "fire_bolt";

const next = (session: BattleRuntimeSession, state: BattleState) =>
  battleRuntimeSessionForTest({ ...session, state });

/** The actor readies the spell for an attack's hit. */
function readies(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  spellId: string,
): BattleRuntimeSession {
  const { subject } = spellAct({ session, spellId });
  return next(
    session,
    requireResolved(
      resolveReadySpellForTest({
        state: session.state,
        actorId,
        procedureRef: subject.procedureRef,
        trigger: "attackHit",
      }),
    ).state,
  );
}

const passes = (session: BattleRuntimeSession, actorId: CombatantId) =>
  next(
    session,
    requireResolved(endTurn({ state: session.state, actorId })).state,
  );

/** The attacker's turn. The Bard holds a Guiding Bolt for an attack's hit. */
function battle(peerlessAim: boolean): BattleRuntimeSession {
  const session = spellBattle({
    cantrips: [spellRecord("fire_bolt")],
    preparedSpells: [spellRecord("scorching_ray")],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    ...(peerlessAim
      ? {
          casterUnitRefs: [
            supportedBattleUnitRef(
              unitLibrary.requireUnit(boonOfCombatProwessUnitId),
            ),
          ],
        }
      : {}),
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("guiding_bolt")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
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
    extraTargetIds: [targetId],
    extraTargetHp: HIT_POINTS,
    extraTargetMaxHp: HIT_POINTS,
    extraTargetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("shield")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
  });
  const bardsTurn = passes(session, attackerId);
  const held = readies(bardsTurn, bardId, "guiding_bolt");
  return [bardId, targetId].reduce(passes, held);
}

/** Advantage on the next attack roll against the target, from before the attack. */
const withEarlierAdvantage = (session: BattleRuntimeSession) =>
  next(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: targetId,
      effect: {
        kind: "nextAttackRollAgainstSelf",
        mode: "advantage",
        sourceProcedureRef: battleProcedureExecutionRefForTest("earlier-bolt"),
        sourceCombatantId: bardId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    }),
  );

function subjectOf(session: BattleRuntimeSession, attack: Attack) {
  if (attack === "a Longsword")
    return weaponAttackSubject(session, "Longsword");
  if (attack !== "a released Fire Bolt")
    return spellAct({ session, spellId: spellOf(attack) }).subject;
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "releaseReadiedSpell" &&
      subject.readiedSpellCasterId === attackerId,
  );
  if (act === undefined) throw new Error("Expected the release's act.");
  return act.subject;
}

const cutsWords = (state: BattleState): BattleInterruptDecision => {
  const { modifier, initialHoles } = reactionModifierChoice(
    battleFrontierInterruptDecisionForState(state)?.choices ?? [],
    cuttingWords.id,
    "attackRollReduction",
  );
  return {
    kind: "resolve",
    responderId: bardId,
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

const releasesGuidingBolt = (
  state: BattleState,
): BattleInterruptDecision | undefined => {
  const release = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "releaseReadiedSpell" &&
      choice.subject.readiedSpellCasterId === bardId,
  );
  return release?.kind === "nestedProcedure" &&
    release.subject.command === "releaseReadiedSpell"
    ? {
        kind: "resolve",
        responderId: bardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: release.subject.procedureRef,
          fills: [],
        },
      }
    : undefined;
};

/** Plays the attack. The Reaction, if any, is to its first hit. */
function played(
  attack: Attack,
  reaction: Reaction,
  has: { readonly earlierAdvantage?: true; readonly peerlessAim?: true } = {},
) {
  const start = battle(has.peerlessAim === true);
  const advantaged =
    has.earlierAdvantage === true ? withEarlierAdvantage(start) : start;
  const session =
    attack === "a released Fire Bolt"
      ? readies(advantaged, attackerId, "fire_bolt")
      : advantaged;
  const subject: BattleSubject = subjectOf(session, attack);
  /** The mode that each roll of the attacker is asked in. */
  const modes: string[] = [];
  let reacted = reaction === "nobody";
  let boltIsOut = false;
  const target = (
    hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  ): BattleFill => {
    if (boltIsOut)
      return spellTargetFill(hole, "guiding_bolt", bardId, targetId);
    return attack === "a Longsword"
      ? attackTargetFill(hole, attackerId, targetId)
      : spellTargetFill(hole, spellOf(attack), attackerId, targetId);
  };
  const roll = (
    hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
  ): BattleFill => {
    const mode = hole.rollMode ?? "normal";
    if (boltIsOut) return attackRollFill(hole, { ...HIT, rollMode: mode });
    modes.push(mode);
    const [replacement] = hole.missToHitReplacements ?? [];
    const fill = attackRollFill(hole, {
      ...(has.peerlessAim === true ? MISS : HIT),
      rollMode: mode,
    });
    return replacement === undefined
      ? fill
      : {
          ...fill,
          value: {
            ...fill.value,
            missToHitReplacementProcedureRef: replacement.procedureRef,
          },
        };
  };
  const { outcome, state } = castThroughReactions({
    session,
    subject,
    answer: (hole) => {
      if (hole.kind === "targetChoice") return target(hole);
      if (hole.kind === "attackRoll") return roll(hole);
      if (hole.kind !== "rolledDice")
        throw new Error(`Nobody answers ${hole.kind}.`);
      boltIsOut = false;
      return damageRollFillWithGroups(
        hole,
        [...hole.label.matchAll(/(\d+)d\d+/g)].map(([, count]) =>
          Array.from({ length: Number(count) }, () => DieRollResult(1)),
        ),
      );
    },
    decide: (responderId, at) => {
      if (reacted) return nobodyReacts(responderId);
      const decision =
        reaction === "Shield"
          ? responderId === targetId
            ? castReactionSpell(responderId, at)
            : undefined
          : responderId !== bardId
            ? undefined
            : reaction === "Cutting Words"
              ? cutsWords(at)
              : releasesGuidingBolt(at);
      if (decision === undefined) return nobodyReacts(responderId);
      reacted = true;
      boltIsOut = reaction === "Guiding Bolt";
      return decision;
    },
    reopen: reopenedCast,
  });
  const struck = state.combatants.get(targetId);
  return {
    outcome,
    reacted,
    modes,
    lost: HIT_POINTS - Number(struck?.hp),
    nextRollHasAdvantage:
      struck?.activeEffects.some(
        ({ kind }) => kind === "nextAttackRollAgainstSelf",
      ) === true,
  };
}

const ONE_ROLL = ATTACKS.filter((attack) => attack !== "an own Scorching Ray");

describe("a Guiding Bolt that hits in the window at an attack's hit", () => {
  test.each(ONE_ROLL)("leaves its Advantage after %s", (attack) => {
    expect(played(attack, "Guiding Bolt")).toEqual({
      outcome: "settled",
      reacted: true,
      modes: ["normal"],
      lost: 1 + 4,
      nextRollHasAdvantage: true,
    });
  });

  test("gives its Advantage to the second ray of Scorching Ray, and to no other", () => {
    expect(played("an own Scorching Ray", "Guiding Bolt")).toEqual({
      outcome: "settled",
      reacted: true,
      modes: ["normal", "advantage", "normal"],
      lost: 3 * 2 + 4,
      nextRollHasAdvantage: false,
    });
  });
});

describe("an Advantage from before the attack", () => {
  test.each(
    ATTACKS.flatMap((attack) =>
      (["nobody", "Shield", "Guiding Bolt"] as const).map((reaction) => ({
        attack,
        reaction,
      })),
    ),
  )("is spent by the first roll of $attack ($reaction)", (play) => {
    const { attack, reaction } = play;
    const { outcome, modes, nextRollHasAdvantage } = played(attack, reaction, {
      earlierAdvantage: true,
    });
    const isRays = attack === "an own Scorching Ray";
    const isBolt = reaction === "Guiding Bolt";
    expect({ outcome, modes, nextRollHasAdvantage }).toEqual({
      outcome: "settled",
      modes: [
        "advantage",
        ...(isRays ? [isBolt ? "advantage" : "normal", "normal"] : []),
      ],
      nextRollHasAdvantage: isBolt && !isRays,
    });
  });
});

test.each(ONE_ROLL)(
  "Cutting Words can be used on the hit that Peerless Aim made of a miss, and changes nothing: %s",
  (attack) => {
    expect(
      played(attack, "Cutting Words", { peerlessAim: true }),
    ).toMatchObject({ outcome: "settled", reacted: true, lost: 1 });
  },
);
