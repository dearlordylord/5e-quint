// "Each time a creature hits you with an attack roll during the spell's
// duration, roll a d6 for each of your remaining duplicates": every route that
// makes a weapon attack asks for that roll, once for each hit.
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-mirror-image-hit-interception
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MIRROR_IMAGE_HIT_INTERCEPTION
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, test } from "vitest";
import {
  ATTACK_ROLL_HOLE_ID,
  FRENZY_DAMAGE_TYPE_HOLE_ID,
} from "./battle-reducer/battle-runtime-protocol.ts";
import { damageRelationshipQuestionId } from "./battle-reducer/damage-relationship-question-id.ts";
import { CUNNING_STRIKE_OPTION_HOLE_ID } from "./battle-reducer/domain-constants.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  interruptDecisionFill,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  unitFeatureDecisionFill,
  wizardId,
} from "./battle-runtime.test-support.ts";
import { hordeBreakerWeaponAttack } from "./horde-breaker-weapon-mastery.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import { beginReaction, HIT } from "./reaction-attack.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackOnWizard,
  battleTable,
  fighterBattle,
  followUpAttackRoll,
  WEAPON_ATTACK_ROUTES,
  withDefense,
} from "./weapon-attack-routes.test-support.ts";

/** Hits the Wizard, but not once Shield raises its Armor Class. */
const WIZARD_HIT = { total: 14, naturalD20: 10 } as const;
const DUPLICATE_HIT = [[1, 2, 3]] as const;
const DUPLICATES_MISSED = [[1, 1, 2]] as const;

function defender(state: BattleState, id: CombatantId) {
  const creature = state.combatants.get(id);
  if (creature === undefined) throw new Error("Expected the defender.");
  const duplicates = creature.activeEffects.find(
    (effect) => effect.kind === "duplicateHitInterception",
  );
  return {
    hp: Number(creature.hp),
    duplicates:
      duplicates?.kind === "duplicateHitInterception"
        ? duplicates.remainingDuplicates
        : 0,
  };
}

type AttackOnWizard = ReturnType<typeof attackOnWizard>;

/** The roll for the Wizard's duplicates, once the attack hits. */
function duplicateRoll({ table, subject, roll }: AttackOnWizard) {
  const hole = table.hole(
    table.answer(subject, attackRollFill(roll, WIZARD_HIT)),
    "rolledDice",
  );
  expect(hole).toMatchObject({
    duplicateHitInterceptionRoll: {
      targetId: wizardId,
      remainingDuplicates: 3,
    },
  });
  return hole;
}

function expectDamageRoll(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
) {
  expect(hole).not.toHaveProperty("duplicateHitInterceptionRoll");
  return hole;
}

/** The turn's record that the Fighter made the attack: its extra attack or its Reaction. */
function attackIsSpent(
  state: BattleState,
  route: (typeof WEAPON_ATTACK_ROUTES)[number],
): boolean {
  const resources = state.currentTurnResources;
  switch (route) {
    case "Attack":
      return resources.actionResources.length === 0;
    case "Opportunity Attack":
      return state.combatants.get(fighterId)?.reactionAvailable === false;
    case "Horde Breaker":
      return resources.huntersPreyHordeBreakerUsedThisTurn.length === 1;
    case "Cleave":
      return resources.weaponMasteryCleaveAttackersUsedThisTurn.includes(
        fighterId,
      );
  }
}

describe.each(WEAPON_ATTACK_ROUTES)("%s against Mirror Image", (route) => {
  test("a duplicate that rolls a 3 or higher takes the hit", () => {
    const attack = attackOnWizard(route);
    const before = defender(attack.table.state(), wizardId);
    const after = attack.table.finish(
      attack.subject,
      damageRollFillWithGroups(duplicateRoll(attack), DUPLICATE_HIT),
    );

    expect(defender(after, wizardId)).toEqual({ hp: before.hp, duplicates: 2 });
    expect(attackIsSpent(after, route)).toBe(true);
  });

  test("the hit goes on to the target when no duplicate rolls a 3", () => {
    const attack = attackOnWizard(route);
    const { table, subject } = attack;
    const before = defender(table.state(), wizardId);
    const damage = expectDamageRoll(
      table.hole(
        table.answer(
          subject,
          damageRollFillWithGroups(duplicateRoll(attack), DUPLICATES_MISSED),
        ),
        "rolledDice",
      ),
    );
    const after = table.finish(
      subject,
      damageRollFillWithGroups(damage, [[1]]),
    );

    expect(defender(after, wizardId).hp).toBeLessThan(before.hp);
    expect(defender(after, wizardId).duplicates).toBe(3);
  });

  test("a Reaction to the hit doesn't ask for the roll again", () => {
    const attack = attackOnWizard(route, {
      wizardSpells: [spellRecord("shield")],
    });
    const { table, subject } = attack;
    table.answer(
      subject,
      damageRollFillWithGroups(duplicateRoll(attack), DUPLICATES_MISSED),
    );
    const { decisionHole } = shieldDecision(table.state());

    expectDamageRoll(
      table.hole(
        table.decide(
          interruptDecisionFill(decisionHole, {
            kind: "decline",
            responderId: wizardId,
          }),
        ),
        "rolledDice",
      ),
    );
  });

  test("Shield can turn the hit into a miss after the roll", () => {
    const attack = attackOnWizard(route, {
      wizardSpells: [spellRecord("shield")],
    });
    const { table, subject } = attack;
    const before = defender(table.state(), wizardId);
    table.answer(
      subject,
      damageRollFillWithGroups(duplicateRoll(attack), DUPLICATES_MISSED),
    );
    const { decisionHole, shield } = shieldDecision(table.state());
    const after = table.finishByDeciding(
      interruptDecisionFill(decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: shield.procedureRef,
          fills: [],
        },
      }),
    );

    expect(defender(after, wizardId)).toEqual({ hp: before.hp, duplicates: 3 });
    expect(attackIsSpent(after, route)).toBe(true);
  });

  test("a miss takes no roll for the duplicates", () => {
    const duplicates = duplicateRoll(attackOnWizard(route));
    const { table, subject, roll } = attackOnWizard(route);

    expect(
      table.refusal(
        subject,
        attackRollFill(roll, { total: 2, naturalD20: 1 }),
        damageRollFillWithGroups(duplicates, DUPLICATES_MISSED),
      ),
    ).toContain("only valid at an attack-roll hit");
  });

  test("a hit on a duplicate takes no damage roll", () => {
    const first = attackOnWizard(route);
    const damage = first.table.hole(
      first.table.answer(
        first.subject,
        damageRollFillWithGroups(duplicateRoll(first), DUPLICATES_MISSED),
      ),
      "rolledDice",
    );
    const attack = attackOnWizard(route);
    const duplicates = duplicateRoll(attack);

    expect(
      attack.table.refusal(
        attack.subject,
        damageRollFillWithGroups(duplicates, DUPLICATE_HIT),
        damageRollFillWithGroups(damage, [[1]]),
      ),
    ).toContain("redirects the hit to a duplicate");
  });
});

function shieldDecision(state: BattleState) {
  const pending = battleFrontierInterruptDecisionForState(state);
  const choice = pending?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "castTriggeredReactionSpell",
  );
  if (
    pending == null ||
    choice?.kind !== "nestedProcedure" ||
    choice.subject.command !== "castTriggeredReactionSpell"
  )
    throw new Error("Expected the Wizard's Shield.");
  return { decisionHole: pending.decisionHole, shield: choice.subject };
}

test.each(["Horde Breaker", "Cleave"] as const)(
  "%s rolls for the second target's duplicates apart from the first target's",
  (followUp) => {
    const session = fighterBattle({
      sense: undefined,
      defenderId: wizardId,
      defense: "mirrorImage",
      wizardSpells: [],
      followUp,
    });
    const table = battleTable(
      battleRuntimeSessionForTest({
        ...session,
        state: withDefense(session.state, goblinId, "mirrorImage"),
      }),
    );
    const attack = {
      table,
      ...followUpAttackRoll(table, followUp, wizardId, DUPLICATES_MISSED[0]),
    };
    const after = table.finish(
      attack.subject,
      damageRollFillWithGroups(duplicateRoll(attack), DUPLICATE_HIT),
    );

    expect(defender(after, goblinId).duplicates).toBe(3);
    expect(defender(after, wizardId).duplicates).toBe(2);
  },
);

test("a Horde Breaker hit on a duplicate doesn't set off Cleave", () => {
  const { session, subject, resolve, targetedHorde } = hordeBreakerWeaponAttack(
    { weaponId: "weapon_greataxe", masteryId: "mastery_cleave" },
  );
  const hit = [
    ...targetedHorde,
    attackRollFill(requireHole(resolve(targetedHorde), "attackRoll"), HIT),
  ];
  const cleave = requireHole(
    resolve([
      ...hit,
      damageRollFillWithGroups(requireHole(resolve(hit), "rolledDice"), [[2]]),
    ]),
    "unitFeatureDecision",
  );
  expect(cleave.label).toBe("Use Cleave");
  const state = withDefense(session.state, skeletonId, "mirrorImage");
  const defended = (...fills: Parameters<typeof resolve>[0]) =>
    resolveBattleSubject({ state, subject, fills: [...hit, ...fills] });
  const duplicateHit = damageRollFillWithGroups(
    requireHole(defended(), "rolledDice"),
    DUPLICATE_HIT,
  );

  const after = requireResolved(defended(duplicateHit)).state;
  expect(defender(after, skeletonId).duplicates).toBe(2);
  expect(
    defended(duplicateHit, unitFeatureDecisionFill(cleave, "use")),
  ).toMatchObject({
    tag: "invalid",
    message: expect.stringContaining("redirects the hit to a duplicate"),
  });
});

/** Answers that only a hit on the target itself asks for. */
const TARGET_HIT_FILLS: readonly BattleFill[] = [
  {
    kind: "damageTypeChoice",
    holeId: FRENZY_DAMAGE_TYPE_HOLE_ID,
    value: "slashing",
  },
  {
    kind: "cunningStrikeOption",
    holeId: CUNNING_STRIKE_OPTION_HOLE_ID,
    value: { kind: "decline" },
  },
  {
    kind: "damageRelationshipDecisions",
    holeId: holeId(`${ATTACK_ROLL_HOLE_ID}:relationships`),
    answers: [
      {
        questionId: damageRelationshipQuestionId([
          "targetDamagedByCasterOrAlly",
          fighterId,
          goblinId,
          wizardId,
        ]),
        answer: true,
      },
    ],
  },
];

describe.each([
  "opportunityAttack",
  "releaseReadiedAttack",
  "retaliationAttack",
] as const)("%s against Mirror Image", (kind) => {
  function throughDuplicateRoll() {
    const { started, subject, facts } = beginReaction(kind, (state) =>
      withDefense(state, goblinId, "mirrorImage"),
    );
    const rolled = attackRollFill(requireHole(started, "attackRoll"), HIT);
    const answer = (...more: Parameters<typeof resolve>[2]) =>
      resolve(started.state, subject, [facts, rolled, ...more]);
    const duplicates = requireHole(answer(), "rolledDice");
    expect(duplicates).toMatchObject({
      duplicateHitInterceptionRoll: { targetId: goblinId },
    });
    return { before: started.state, answer, duplicates };
  }
  const resolve = (
    state: BattleState,
    subject: BattleSubject,
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state, subject, fills });

  test("a duplicate takes the hit and the Reaction is spent", () => {
    const { before, answer, duplicates } = throughDuplicateRoll();
    const { state } = requireResolved(
      answer(damageRollFillWithGroups(duplicates, DUPLICATE_HIT)),
    );

    expect(defender(state, goblinId)).toEqual({
      hp: defender(before, goblinId).hp,
      duplicates: 2,
    });
    expect(state.combatants.get(fighterId)?.reactionAvailable).toBe(false);
    expect(state.readiedResponses.has(fighterId)).toBe(false);
    expect(state.interruptStack).toEqual([]);
  });

  test.each(TARGET_HIT_FILLS)(
    "a hit on a duplicate takes no $kind fill",
    (targetHitFill) => {
      const { answer, duplicates } = throughDuplicateRoll();
      expect(
        answer(
          damageRollFillWithGroups(duplicates, DUPLICATE_HIT),
          targetHitFill,
        ),
      ).toMatchObject({
        tag: "invalid",
        message: expect.stringContaining("redirects the hit to a duplicate"),
      });
    },
  );

  test("the hit goes on to its damage when no duplicate takes it", () => {
    const { answer, duplicates } = throughDuplicateRoll();
    expectDamageRoll(
      requireHole(
        answer(damageRollFillWithGroups(duplicates, DUPLICATES_MISSED)),
        "rolledDice",
      ),
    );
  });
});
