// spells.md:4709, Sanctuary: "any creature who targets the warded creature
// with an attack roll or a damaging spell must succeed on a Wisdom saving
// throw or either choose a new target or lose the attack or spell."
// A Fighter's Opportunity Attack and released readied attack on a Goblin
// that a Cleric's Sanctuary wards. Only the readied attack may turn to the
// Cleric (ASSUMPTIONS.md A226).
import { describe, expect, test } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetSpatialFact,
  chosenTargetFactsForTest,
  battleFrontierInterruptDecisionForState,
  damageRollFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  interruptDecisionFill,
  movementFeet,
  reactionModifierChoice,
  readyDeclarationFillForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  targetFill,
  testGrazeWeaponUnitRef,
  testGreataxeAttack,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE,
  TARGETING_SAVE_INTERDICTION_LOSS_REQUIRED_MESSAGE,
} from "./battle-reducer/targeting-save-interdiction.ts";
import {
  beginReaction,
  grazeSeed,
  HIT,
} from "./reaction-attack.test-support.ts";
import {
  withinFighterReach,
  sanctuaryCleric,
  sanctuaryClericId,
  hellishRebukeCaster,
  rebukerId,
  uncannyDodgeRogue,
  uncannyDodgeRogueId,
  wardSaveFill,
  wardedGoblinBattle,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

// A Retaliation attack answers damage that the warded creature dealt, and
// dealing damage ends Sanctuary, so no ward is left to save against.
const KINDS = ["opportunityAttack", "releaseReadiedAttack"] as const;

const NOT_A_NEW_TARGET = expect.stringContaining(
  "isn't one of the creatures that the attack or spell can target instead",
);

function wardedReaction(kind: (typeof KINDS)[number]) {
  const { started, subject, facts } = beginReaction(
    kind,
    undefined,
    false,
    undefined,
    wardedGoblinBattle(),
  );
  const ward = requireHole(started, "targetingSaveInterdictionOutcome");
  // The release takes its target from the trigger.
  const replayed =
    started.frontier.kind === "holes"
      ? (started.frontier.replaySubject ?? subject)
      : subject;
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) =>
    resolveBattleSubject({
      state: started.state,
      subject: replayed,
      fills: [facts, ...fills],
    });
  return { started, ward, resolve, facts, subject: replayed };
}

type HpState = {
  readonly combatants: ReadonlyMap<string, { readonly hp: unknown }>;
};
const hpOf = (state: HpState, id: string) =>
  Number(state.combatants.get(id)?.hp);
const hp = (state: HpState) => hpOf(state, goblinId);

describe("Sanctuary against a reaction attack", () => {
  test.each(KINDS)(
    "%s asks the attacker's Wisdom save before the roll",
    (kind) => {
      const { ward } = wardedReaction(kind);
      expect(ward).toMatchObject({
        replacementTargetKind: "attackRoll",
        // A readied attack can turn to the Cleric it also reaches.
        choices: kind === "releaseReadiedAttack" ? [sanctuaryClericId] : [],
      });
      // No answer to it leaves the Reaction unspent.
      expect(ward).not.toHaveProperty("attack.endsReactionIfImpossible");
    },
  );

  test.each(KINDS)(
    "%s is lost on a failed save, and its Reaction is spent",
    (kind) => {
      const { started, ward, resolve } = wardedReaction(kind);
      const lost = requireResolved(
        resolve([wardSaveFill(ward, "losesTheAttack")]),
      );
      expect(hp(lost.state)).toBe(hp(started.state));
      expect(
        lost.snapshot.combatants.find((c) => c.combatantId === fighterId)
          ?.reactionAvailable,
      ).toBe(false);
      if (kind === "releaseReadiedAttack") {
        expect(lost.state.readiedResponses.has(fighterId)).toBe(false);
      }
    },
  );

  test("an Opportunity Attack can't move to the Cleric, and a failed save must lose it", () => {
    const { ward, resolve } = wardedReaction("opportunityAttack");
    expect(
      resolve([wardSaveFill(ward, { newTargetId: sanctuaryClericId })]),
    ).toMatchObject({ tag: "invalid", message: NOT_A_NEW_TARGET });
    expect(resolve([wardSaveFill(ward, "failsWithoutOutcome")])).toEqual(
      expect.objectContaining({
        tag: "invalid",
        message: TARGETING_SAVE_INTERDICTION_LOSS_REQUIRED_MESSAGE,
      }),
    );
  });

  test("a readied attack's failed save needs a new target or the attack lost", () => {
    const { ward, resolve } = wardedReaction("releaseReadiedAttack");
    expect(resolve([wardSaveFill(ward, "failsWithoutOutcome")])).toEqual(
      expect.objectContaining({
        tag: "invalid",
        message: TARGETING_SAVE_INTERDICTION_FAILED_OUTCOME_REQUIRED_MESSAGE,
      }),
    );
    expect(
      resolve([wardSaveFill(ward, { newTargetId: goblinId })]),
    ).toMatchObject({ tag: "invalid", message: NOT_A_NEW_TARGET });
  });

  test("a readied attack turned to the Cleric hits the Cleric", () => {
    const { started, ward, resolve } = wardedReaction("releaseReadiedAttack");
    const moved = wardSaveFill(ward, {
      newTargetId: sanctuaryClericId,
      spatialFacts: [withinFighterReach(started.state)],
    });
    const roll = requireHole(resolve([moved]), "attackRoll");
    const hit = attackRollFill(roll, HIT);
    const damage = requireHole(resolve([moved, hit]), "rolledDice");
    const done = requireResolved(
      resolve([moved, hit, damageRollFillWithGroups(damage, [[1]])]),
    );
    expect(hpOf(done.state, sanctuaryClericId)).toBeLessThan(
      hpOf(started.state, sanctuaryClericId),
    );
    expect(hp(done.state)).toBe(hp(started.state));
    expect(done.state.readiedResponses.has(fighterId)).toBe(false);
  });

  // The save is made when the attack chooses its target, so before the roll.
  test("a ward that the Cleric gains after the roll asks the turned attack no save", () => {
    const { ward, resolve, facts, subject } = wardedReaction(
      "releaseReadiedAttack",
    );
    const moved = wardSaveFill(ward, {
      newTargetId: sanctuaryClericId,
      spatialFacts: [withinFighterReach(wardedGoblinBattle())],
    });
    const roll = requireHole(resolve([moved]), "attackRoll");
    const hit = attackRollFill(roll, HIT);
    const rolled = resolve([moved, hit]);
    if (rolled.tag !== "needsHoles") throw new Error("Expected the damage.");
    const later = resolveBattleSubject({
      state: withSanctuaryOn(rolled.state, sanctuaryClericId),
      subject,
      fills: [facts, moved, hit],
    });
    expect(requireHole(later, "rolledDice")).toEqual(
      requireHole(rolled, "rolledDice"),
    );
  });

  test.each(KINDS)("%s goes on to its roll after a passed save", (kind) => {
    const { ward, resolve } = wardedReaction(kind);
    const passed = wardSaveFill(ward, "passes");
    const roll = requireHole(resolve([passed]), "attackRoll");
    // The hit asks for its damage next.
    requireHole(resolve([passed, attackRollFill(roll, HIT)]), "rolledDice");
  });
});

/**
 * The Fighter readies an attack on its turn, and the Goblin, warded by the
 * Cleric's Sanctuary, reports the trigger on its own. The Fighter releases the
 * attack at the Goblin. A Rogue with Uncanny Dodge and a Warlock with Hellish
 * Rebuke stand in reach too.
 */
function readiedAttackAtWardedGoblin(
  fighter: {
    readonly seed: Omit<
      NonNullable<Parameters<typeof fighterVsGoblinBattle>[0]>,
      "others"
    >;
    readonly weapon: string;
  } = { seed: grazeSeed, weapon: String(testGrazeWeaponUnitRef().unit.id) },
) {
  const state = withSanctuaryOn(
    fighterVsGoblinBattle({
      ...fighter.seed,
      others: [sanctuaryCleric(), uncannyDodgeRogue(), hellishRebukeCaster()],
    }),
  );
  const table = battleTable(
    battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForTest(new Map()),
    }),
  );
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(state, fighter.weapon),
  );
  const ready = { tag: "action", actorId: fighterId, action: "ready" } as const;
  const declaration = table.hole(table.answer(ready), "readyDeclaration");
  const response = declaration.responseChoices.find(
    (choice) =>
      choice.kind === "attack" &&
      choice.selection.procedureRef === selection.procedureRef,
  );
  if (response === undefined) throw new Error("Expected the Ready attack.");
  table.finish(
    ready,
    readyDeclarationFillForTest(
      declaration,
      "the goblin comes within reach",
      response,
    ),
  );
  table.finish({
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "endTurn",
  });
  table.answer({
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "reportReadyTrigger",
    readiedActorId: fighterId,
  });
  const release = battleFrontierInterruptDecisionForState(table.state());
  if (release === null) throw new Error("Expected the release.");
  const started = table.decide(
    interruptDecisionFill(release.decisionHole, {
      kind: "resolve",
      responderId: fighterId,
      choice: {
        kind: "releaseReadiedAttack",
        targetId: goblinId,
        procedureRef: selection.procedureRef,
        fills: [
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_TARGET_HOLE_ID,
            spatialFacts: [
              attackTargetDistanceSpatialFact(
                fighterId,
                goblinId,
                selection,
                movementFeet(5),
              ),
            ],
          },
        ],
      },
    }),
  );
  if (started.kind !== "holes") throw new Error("Expected the ward's save.");
  return {
    table,
    initial: state,
    subject: started.replaySubject,
    ward: table.hole(started, "targetingSaveInterdictionOutcome"),
  };
}

describe("a readied attack that the Fighter turns to another creature after a failed save, played one answer at a time", () => {
  test.each([
    { rogueAnswer: "decline", lost: 7 },
    // Uncanny Dodge halves the damage, rounded down.
    { rogueAnswer: "resolve", lost: 3 },
  ] as const)(
    "the Rogue's Uncanny Dodge ($rogueAnswer) comes before the damage, and the Rogue loses $lost Hit Points",
    ({ rogueAnswer, lost }) => {
      const { table, initial, subject, ward } = readiedAttackAtWardedGoblin();
      expect(ward.choices).toEqual(
        expect.arrayContaining([sanctuaryClericId, uncannyDodgeRogueId]),
      );
      const roll = table.hole(
        table.answer(
          subject,
          wardSaveFill(ward, {
            newTargetId: uncannyDodgeRogueId,
            spatialFacts: [withinFighterReach(initial, uncannyDodgeRogueId)],
          }),
        ),
        "attackRoll",
      );
      table.answer(subject, attackRollFill(roll, HIT));
      const dodge = battleFrontierInterruptDecisionForState(table.state());
      if (dodge === null) throw new Error("Expected the Rogue's Reaction.");
      const { modifier } = reactionModifierChoice(
        dodge.choices,
        "rogue_uncanny_dodge",
        "attackDamageReduction",
      );
      const damage = table.hole(
        table.decide(
          interruptDecisionFill(
            dodge.decisionHole,
            rogueAnswer === "decline"
              ? { kind: "decline", responderId: uncannyDodgeRogueId }
              : {
                  kind: "resolve",
                  responderId: uncannyDodgeRogueId,
                  choice: {
                    kind: "reactionRollOrDamageReduction",
                    procedureRef: modifier.procedureRef,
                    modifierKind: "attackDamageReduction",
                    fills: [],
                  },
                },
          ),
        ),
        "rolledDice",
      );
      table.finish(subject, damageRollFill(damage, 4));
      const done = table.state();
      expect(
        hpOf(initial, uncannyDodgeRogueId) - hpOf(done, uncannyDodgeRogueId),
      ).toBe(lost);
      expect(hp(done)).toBe(hp(initial));
      expect(done.readiedResponses.has(fighterId)).toBe(false);
      expect(done.interruptStack).toEqual([]);
    },
  );

  test.each([true, false])(
    "the Warlock's Hellish Rebuke comes after the damage only when the Warlock sees the Fighter (sees: %s)",
    (sees) => {
      const { table, initial, subject, ward } = readiedAttackAtWardedGoblin();
      const roll = table.hole(
        table.answer(
          subject,
          wardSaveFill(ward, {
            newTargetId: rebukerId,
            spatialFacts: [
              withinFighterReach(initial, rebukerId),
              ...damageSourceFactsAsAsked(ward, {
                nearSourceId: fighterId,
                reactorIds: [rebukerId],
                reactorSeesSource: sees,
              }),
            ],
          }),
        ),
        "attackRoll",
      );
      const damage = table.hole(
        table.answer(subject, attackRollFill(roll, HIT)),
        "rolledDice",
      );
      if (sees) {
        table.answer(subject, damageRollFill(damage, 1));
        const rebuke = battleFrontierInterruptDecisionForState(table.state());
        if (rebuke === null) throw new Error("Expected Hellish Rebuke.");
        expect(rebuke.choices).toEqual([
          expect.objectContaining({
            kind: "nestedProcedure",
            subject: expect.objectContaining({
              command: "castTriggeredReactionSpell",
              reactorId: rebukerId,
            }),
          }),
        ]);
        table.finishDecision(
          interruptDecisionFill(rebuke.decisionHole, {
            kind: "decline",
            responderId: rebukerId,
          }),
        );
      } else {
        table.finish(subject, damageRollFill(damage, 1));
      }
      const done = table.state();
      expect(hpOf(done, rebukerId)).toBeLessThan(hpOf(initial, rebukerId));
      expect(hp(done)).toBe(hp(initial));
      expect(done.readiedResponses.has(fighterId)).toBe(false);
      expect(done.interruptStack).toEqual([]);
    },
  );

  // equipment.md, Cleave: "you can make a melee attack roll with the weapon
  // against a second creature within 5 feet of the first".
  test("Cleave follows the attack at its new target, and the Rogue's Uncanny Dodge waits for Cleave's hit", () => {
    const weapon = "Greataxe";
    const { table, initial, subject, ward } = readiedAttackAtWardedGoblin({
      seed: {
        characterUnitRefs: masteryCleaveUnitRefs(),
        weaponMasteries: greataxeWeaponMasterySelections(),
        attack: testGreataxeAttack(),
      },
      weapon,
    });
    const roll = table.hole(
      table.answer(
        subject,
        wardSaveFill(ward, {
          newTargetId: sanctuaryClericId,
          spatialFacts: [
            withinFighterReach(initial, sanctuaryClericId, weapon),
          ],
        }),
      ),
      "attackRoll",
    );
    const damage = table.hole(
      table.answer(subject, attackRollFill(roll, HIT)),
      "rolledDice",
    );
    const cleave = table.hole(
      table.answer(subject, damageRollFill(damage, 1)),
      "unitFeatureDecision",
    );
    expect(cleave).toMatchObject({ label: "Use Cleave" });
    const second = table.hole(
      table.answer(subject, unitFeatureDecisionFill(cleave, "use")),
      "targetChoice",
    );
    const selection = attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(initial, weapon),
    );
    const cleaveRoll = table.hole(
      table.answer(
        subject,
        targetFill(second, uncannyDodgeRogueId, [
          attackTargetSpatialFact(fighterId, uncannyDodgeRogueId, selection),
          ...chosenTargetFactsForTest(second, uncannyDodgeRogueId),
        ]),
      ),
      "attackRoll",
    );
    table.answer(subject, attackRollFill(cleaveRoll, HIT));
    const dodge = battleFrontierInterruptDecisionForState(table.state());
    if (dodge === null) throw new Error("Expected the Rogue's Reaction.");
    const cleaveDamage = table.hole(
      table.decide(
        interruptDecisionFill(dodge.decisionHole, {
          kind: "decline",
          responderId: uncannyDodgeRogueId,
        }),
      ),
      "rolledDice",
    );
    table.finish(subject, damageRollFill(cleaveDamage, 1));
    const done = table.state();
    for (const id of [sanctuaryClericId, uncannyDodgeRogueId]) {
      expect(hpOf(done, id)).toBeLessThan(hpOf(initial, id));
    }
    expect(hp(done)).toBe(hp(initial));
    expect(
      done.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);
    expect(done.readiedResponses.has(fighterId)).toBe(false);
    expect(done.interruptStack).toEqual([]);
  });
});
