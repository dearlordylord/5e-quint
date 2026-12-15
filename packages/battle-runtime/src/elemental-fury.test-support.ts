import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { battleActDruidWildShapePresentation } from "./battle-act-composition.ts";
import {
  attackDamageDispositionFill,
  attackDamageDispositionHoleAfterFills,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  battleId,
  battleResolutionHolesForTest,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActCandidates,
  discoverBattleActs,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  syntheticClassFeatureForTest,
  testLongswordAttack,
  triggeredUseDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import type { BattleSubject, CombatantId } from "./index.ts";

/** A Druid of level 7, the level that grants Elemental Fury. */
export const ELEMENTAL_FURY_CLASS_LEVELS = [
  { className: "druid", level: 7 },
] as const;

type AttackSubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
>;

/** The SRD Elemental Fury record with one of its options chosen. */
export function chosenElementalFury(
  optionId: "potent_spellcasting" | "primal_strike",
  classLevels: Parameters<
    typeof syntheticClassFeatureForTest
  >[1] = ELEMENTAL_FURY_CLASS_LEVELS,
) {
  const elementalFury = unitLibrary.requireUnit("druid_elemental_fury");
  if (elementalFury.kind !== "class_feature") {
    throw new Error("Expected Elemental Fury to be a class feature.");
  }
  return syntheticClassFeatureForTest(elementalFury, classLevels, {
    kind: "classFeatureOption",
    optionId,
  });
}

/**
 * A Druid (level 7 unless given) who chose Primal Strike, holding a longsword
 * and knowing the Riding Horse form, against a Goblin Warrior (AC 15, 10 HP).
 */
export function primalStrikeDruidBattle(
  classLevels: Parameters<
    typeof chosenElementalFury
  >[1] = ELEMENTAL_FURY_CLASS_LEVELS,
) {
  const strike = chosenElementalFury("primal_strike", classLevels);
  return startBattleSessionRight({
    battleId: battleId("elemental-fury-primal-strike"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels,
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: [
          assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_riding_horse"),
          ),
        ],
        unitFeatures: [strike.feature],
        characterUnitRefs: [strike.unitRef],
        attack: testLongswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

/** The Druid assumes the Riding Horse form with Wild Shape (a Bonus Action). */
export function assumeRidingHorseForm(
  session: ReturnType<typeof primalStrikeDruidBattle>,
): BattleState {
  const wildShape = discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "druidWildShape" &&
      act.subject.action === "assumeForm" &&
      battleActDruidWildShapePresentation(act)?.formStatBlockId ===
        "stat_block_riding_horse",
  )?.subject;
  if (wildShape?.tag !== "druidWildShape") {
    throw new Error("Expected the Riding Horse Wild Shape act.");
  }
  const initial = resolveBattleSubject({
    state: session.state,
    subject: wildShape,
    fills: [],
  });
  const disposition =
    initial.tag === "needsHoles"
      ? battleResolutionHolesForTest(initial).find(
          (hole) => hole.kind === "wildShapeEquipmentDisposition",
        )
      : undefined;
  // The held longsword merges into the form.
  return requireResolved(
    disposition?.kind !== "wildShapeEquipmentDisposition"
      ? initial
      : resolveBattleSubject({
          state: session.state,
          subject: wildShape,
          fills: [
            {
              kind: "wildShapeEquipmentDisposition",
              holeId: disposition.holeId,
              value: {
                formLimbs: { kind: "cannotHandleObjects" },
                choices: disposition.candidates.map((item) => ({
                  item,
                  disposition: "merges" as const,
                })),
              },
            },
          ],
        }),
  ).state;
}

/** The Druid's only attack in Riding Horse form: Hooves (1d8 + 3). */
export function wildShapeFormAttackSubject(state: BattleState): AttackSubject {
  const subject = discoverBattleActCandidates(state).find(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === fighterId,
  )?.subject;
  if (subject?.tag !== "action" || subject.action !== "attack") {
    throw new Error("Expected the Wild Shape form's attack.");
  }
  return subject;
}

/** The attack's roll hits the Goblin Warrior (15 against AC 15). */
export function attackHitFills(state: BattleState, subject: AttackSubject) {
  const target = attackInitialTargetHole(state, subject);
  return [
    attackTargetFill(
      target,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(
      attackRollHoleAfterTarget(state, target, subject, goblinId),
      {
        total: 15,
        naturalD20: 10,
      },
    ),
  ];
}

/**
 * A hit whose Primal Strike use takes the given choice, its damage dice rolled
 * as given: the attack's own dice, then any Primal Strike dice.
 */
export function primalStrikeHit(
  state: BattleState,
  subject: AttackSubject,
  choice: "fire" | "thunder" | "decline",
  damageRolls: readonly (readonly number[])[],
): BattleState {
  const hit = attackHitFills(state, subject);
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: hit }),
    "triggeredUseDecision",
  );
  const decided = [...hit, triggeredUseDecisionFill(decision, choice)];
  const damage = requireHole(
    resolveBattleSubject({ state, subject, fills: decided }),
    "rolledDice",
  );
  const rolled = [...decided, damageRollFillWithGroups(damage, damageRolls)];
  // Only a hit with more than one damage type asks how its damage applies.
  const afterRoll = resolveBattleSubject({ state, subject, fills: rolled });
  return requireResolved(
    afterRoll.tag === "resolved"
      ? afterRoll
      : resolveBattleSubject({
          state,
          subject,
          fills: [
            ...rolled,
            attackDamageDispositionFill(
              attackDamageDispositionHoleAfterFills(state, subject, rolled),
              { kind: "ordinaryDamage" },
            ),
          ],
        }),
  ).state;
}

/** A combatant's current Hit Points. */
export function currentHp(
  state: BattleState,
  combatantId: CombatantId,
): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}
