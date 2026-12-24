// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.WOUND_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Bearded Devil, "Infernal
// Glaive": "If the target is a creature and doesn't already have an infernal
// wound, it is subjected to the following effect. Constitution Saving Throw: DC
// 12. Failure: The target receives an infernal wound. While wounded, the target
// loses 5 (1d10) Hit Points at the start of each of its turns. The wound closes
// after 1 minute, after a spell restores Hit Points to the target, or after the
// target or a creature within 5 feet of it takes an action to stanch the wound,
// doing so by succeeding on a DC 12 Wisdom (Medicine) check."
import { ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION } from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Hp } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { applyHpHealing } from "./battle-reducer/damage-apply.ts";
import { applyLinkedSpellSelfHealing } from "./battle-reducer/spells-damage-fills.ts";
import { applySpellHpHealing, woundEffects } from "./battle-reducer/wounds.ts";
import {
  actionSurgeResource,
  battleId,
  battleResolutionHolesForTest,
  characterSeed,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  findAct,
  findHole,
  goblinId,
  interruptDecisionFill,
  readyDeclarationFillForTest,
  removeBattleCombatantsRight,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleRight,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  castDeathWard,
  damageProtections,
  deathWardClericSeed,
} from "./death-ward.test-support.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  combatantId,
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  attackSubject,
  battleAfterAttack,
  combatantHasCondition,
  concentrates,
  concentrating,
  hpLost,
  monster,
  pendingHolesRoundTrip,
  rolledAttack,
  rolledOpportunityAttack,
  rolledReadiedAttack,
  snapshotRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";
import {
  abilityCheckFill,
  attackDamageDispositionFill,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE } from "./unit-profile-admission.test-support.ts";

const GLAIVE = "Infernal Glaive";
const GLAIVE_DAMAGE = 8;
const STANCH_DC = 12;
const rogueId = combatantId("rogue");

/** A Bearded Devil, then the fighter it attacks, then a Rogue. */
const beardedDevil = (
  fighter: Partial<Parameters<typeof characterSeed>[0]> = {},
  fighterSeed: (
    input: Parameters<typeof characterSeed>[0],
  ) => ReturnType<typeof characterSeed> = characterSeed,
): BattleState =>
  startBattleRight({
    battleId: battleId("battle-infernal-wound"),
    combatants: [
      monster("bearded_devil", goblinId, 20),
      fighterSeed({
        initiative: 10,
        currentHp: 200,
        maxHp: 200,
        ...fighter,
      }),
      characterSeed({
        combatantId: rogueId,
        displayName: "Rogue",
        initiative: 5,
      }),
    ],
  });

const saveFill = (asked: BattleResolutionResult, succeeded: boolean) =>
  savingThrowOutcomeFill(requireHole(asked, "savingThrowOutcome"), [
    { targetId: fighterId, succeeded },
  ]);

const afterGlaive = (state: BattleState, succeeded = false): BattleState => {
  const { subject, fills, result } = rolledAttack({
    state,
    attackName: GLAIVE,
    notation: "static",
  });
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [...fills, saveFill(result, succeeded)],
    }),
  ).state;
};

const lossRoll = (asked: BattleResolutionResult, lost: number) =>
  damageRollFillWithGroups(requireHole(asked, "rolledDice"), [[lost]]);

/** The start of the fighter's turn, up to and with its wound's roll. */
const rolledLoss = (state: BattleState, lost: number) => {
  const fills = [lossRoll(endTurn({ state, actorId: goblinId }), lost)];
  return {
    fills,
    result: endTurn({ state, actorId: goblinId, fills }),
  };
};

const fightersTurn = (state: BattleState, lost: number): BattleState =>
  requireResolved(rolledLoss(state, lost).result).state;

const afterTurnOf = (state: BattleState, actorId: CombatantId): BattleState =>
  requireResolved(endTurn({ state, actorId })).state;

/** From the fighter's turn to the devil's next one. */
const toDevilsTurn = (state: BattleState): BattleState =>
  afterTurnOf(afterTurnOf(state, fighterId), rogueId);

const isWounded = (state: BattleState) =>
  woundEffects(state.combatants.get(fighterId)).length > 0;

const wound = (state: BattleState) => {
  const [first] = woundEffects(state.combatants.get(fighterId));
  if (first === undefined) throw new Error("Expected the wound.");
  return first;
};

/** The fighter's hit points, and its Temporary Hit Points. */
const hitPoints = (state: BattleState) => {
  const { hp, tempHp } = requireCombatant(state, fighterId);
  return [Number(hp), Number(tempHp)];
};

const withHitPoints = (
  state: BattleState,
  { hp, tempHp = 0 }: { readonly hp: number; readonly tempHp?: number },
  creatureId: CombatantId = fighterId,
): BattleState => {
  const creature = requireCombatant(state, creatureId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(creatureId, {
      ...creature,
      hp: Hp(hp),
      tempHp: Hp(tempHp),
      positiveHpUnconscious: null,
    }),
  };
};

/** The devil's turn ends with nothing asked of the fighter or taken from it. */
const expectNoLoss = (state: BattleState) =>
  expect(hpLost(state, afterTurnOf(state, goblinId))).toBe(0);

describe("battle runtime: a hit's infernal wound", () => {
  test("a failure wounds the target", () => {
    const state = beardedDevil();
    const hit = afterGlaive(state);

    expect(hpLost(state, hit)).toBe(GLAIVE_DAMAGE);
    expect(wound(hit)).toMatchObject({
      woundKind: "infernal",
      sourceCombatantId: goblinId,
      sourceProcedureRef: attackSubject(state, GLAIVE).procedureRef,
      turnStartHitPointLoss: { dice: 1, dieSize: 10 },
      stanchCheck: { ability: "wis", skill: "medicine", dc: STANCH_DC },
      expiresAt: { kind: "duration", durationTicks: 10 },
    });
    expect(snapshotRoundTrip(hit)).toEqual(snapshotBattle(hit));
  });

  test("a success leaves the damage alone", () => {
    const state = beardedDevil();
    const hit = afterGlaive(state, true);

    expect(hpLost(state, hit)).toBe(GLAIVE_DAMAGE);
    expect(isWounded(hit)).toBe(false);
    expectNoLoss(hit);
  });

  test("a target that is wounded already makes no saving throw", () => {
    const later = toDevilsTurn(fightersTurn(afterGlaive(beardedDevil()), 5));
    const again = battleAfterAttack({ state: later, attackName: GLAIVE });

    expect(hpLost(later, again)).toBe(GLAIVE_DAMAGE);
    expect(woundEffects(again.combatants.get(fighterId))).toEqual([
      wound(later),
    ]);
  });

  test("an Opportunity Attack and a readied attack wound too", () => {
    const state = afterTurnOf(beardedDevil(), goblinId);
    const savingThrow = (asked: BattleResolutionResult) =>
      saveFill(asked, false);

    for (const attack of [
      rolledOpportunityAttack({ state, attackName: GLAIVE, savingThrow }),
      rolledReadiedAttack(state, GLAIVE, [], savingThrow),
    ]) {
      expect(isWounded(requireResolved(attack).state)).toBe(true);
    }
  });
});

describe("battle runtime: a wound's Hit Point loss", () => {
  test("the table rolls it at the start of each of the target's turns", () => {
    const hit = afterGlaive(beardedDevil());
    const asked = requireHole(
      endTurn({ state: hit, actorId: goblinId }),
      "rolledDice",
    );

    expect(asked).toMatchObject({
      label: "Hit Points lost to a wound (1d10)",
      woundHitPointLoss: {
        targetId: fighterId,
        effectRef: wound(hit).effectRef,
        expr: { dice: 1, dieSize: 10 },
      },
    });
    // The loss is the wound's, not the devil's, so the question names none.
    expect(asked).not.toHaveProperty("woundHitPointLoss.sourceCombatantId");
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(asked),
      ),
    ).toEqual(asked);
    const first = fightersTurn(hit, 7);
    const second = fightersTurn(toDevilsTurn(first), 4);
    expect(hpLost(hit, first)).toBe(7);
    expect(hpLost(hit, second)).toBe(11);
  });

  test("only the wound's own die answers, once", () => {
    const hit = afterGlaive(beardedDevil());
    const roll = lossRoll(endTurn({ state: hit, actorId: goblinId }), 5);

    for (const fills of [
      [{ ...roll, value: [{ dieSize: 10, results: [5, 5] }] }],
      [roll, roll],
    ]) {
      expect(
        endTurn({
          state: hit,
          actorId: goblinId,
          fills: fills as readonly BattleFill[],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test("Temporary Hit Points don't absorb it", () => {
    const hit = withHitPoints(afterGlaive(beardedDevil()), {
      hp: 20,
      tempHp: 6,
    });

    expect(hitPoints(fightersTurn(hit, 7))).toEqual([13, 6]);
  });

  test("it isn't damage: Resistance and Concentration don't come up", () => {
    const hit = concentrating(afterGlaive(beardedDevil()), GLAIVE);
    const resistant = battleStateWithAllocatedEffectForTest({
      state: hit,
      ownerId: fighterId,
      effect: {
        kind: "damageResistance",
        damageType: "slashing",
        sourceProcedureRef: attackSubject(hit, GLAIVE).procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });
    const turn = fightersTurn(resistant, 10);

    expect(hpLost(resistant, turn)).toBe(10);
    expect(concentrates(turn)).toBe(true);
  });

  test("it can bring a character to 0 Hit Points, however low its maximum", () => {
    const hit = concentrating(
      afterGlaive(beardedDevil({ currentHp: 12, maxHp: 12 })),
      GLAIVE,
    );
    const lowMaximum = afterGlaive(beardedDevil({ currentHp: 9, maxHp: 9 }));
    const down = fightersTurn(hit, 4);

    expect(hitPoints(down)).toEqual([0, 0]);
    expect(combatantHasCondition(down, "unconscious")).toBe(true);
    expect(concentrates(down)).toBe(false);
    // 9 or more past 0 would kill it outright, were it damage.
    expect(requireCombatant(fightersTurn(lowMaximum, 10), fighterId)).toEqual(
      expect.objectContaining({
        hp: 0,
        zeroHpLifecycle: expect.objectContaining({
          deathSaves: expect.objectContaining({ tag: "dying" }),
        }),
      }),
    );
  });

  test("a creature with 0 Hit Points loses none, and makes its Death Saving Throw", () => {
    const down = toDevilsTurn(
      fightersTurn(afterGlaive(beardedDevil({ currentHp: 12, maxHp: 12 })), 10),
    );

    expect(isWounded(down)).toBe(true);
    expect(
      battleResolutionHolesForTest(
        requireNeedsHoles(endTurn({ state: down, actorId: goblinId })),
      ).map(({ kind }) => kind),
    ).toEqual(["deathSavingThrow"]);
  });

  const enduring = () => {
    const unit = unitLibrary.requireUnit("orc_relentless_endurance");
    return afterGlaive(
      beardedDevil({
        currentHp: 12,
        maxHp: 12,
        resources: [{ unit }],
        characterUnitRefs: [
          {
            unit,
            supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
          },
        ],
      }),
    );
  };

  test("Relentless Endurance can answer the drop to 0 Hit Points", () => {
    const hit = enduring();
    const { fills, result } = rolledLoss(hit, 10);
    const disposition = requireHole(result, "attackDamageDisposition");
    const [ordinary, replacement] = disposition.choices;
    if (ordinary === undefined || replacement === undefined) {
      throw new Error("Expected both choices.");
    }
    const after = (choice: typeof ordinary) =>
      requireResolved(
        endTurn({
          state: hit,
          actorId: goblinId,
          fills: [...fills, attackDamageDispositionFill(disposition, choice)],
        }),
      ).state;

    expect(replacement.kind).toBe("zeroHitPointReplacement");
    expect(disposition).not.toHaveProperty("attackerId");
    expect(hitPoints(after(replacement))).toEqual([1, 0]);
    expect(hitPoints(after(ordinary))).toEqual([0, 0]);
    expect(
      endTurn({
        state: hit,
        actorId: goblinId,
        fills: [
          ...fills,
          attackDamageDispositionFill(disposition, { kind: "knockOut" }),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("Death Ward leaves 1 Hit Point, and ends", () => {
    const turn = fightersTurn(
      afterGlaive(beardedDevil({}, deathWardClericSeed)),
      5,
    );
    const warded = withHitPoints(
      toDevilsTurn(castDeathWard(turn, fighterId, fighterId).state),
      { hp: 3 },
    );
    const lost = fightersTurn(warded, 10);

    expect(damageProtections(warded, fighterId)).toHaveLength(1);
    expect(hitPoints(lost)).toEqual([1, 0]);
    expect(damageProtections(lost, fighterId)).toEqual([]);
    expect(isWounded(lost)).toBe(true);
  });

  test("the wound outlasts the devil", () => {
    const hit = afterGlaive(beardedDevil());
    const deadDevil = withHitPoints(hit, { hp: 0 }, goblinId);

    expect(hpLost(hit, fightersTurn(deadDevil, 6))).toBe(6);
  });

  test("the wound outlasts the devil's place in the battle", () => {
    const roguesTurn = afterTurnOf(fightersTurn(enduring(), 1), fighterId);
    const left = removeBattleCombatantsRight({
      state: roguesTurn,
      combatantIds: [goblinId],
    });
    const start = (fills: readonly BattleFill[]) =>
      endTurn({ state: left, actorId: rogueId, fills });
    const pending = requireNeedsHoles(start([]));
    const roll = lossRoll(pending, 10);
    const dropping = requireNeedsHoles(start([roll]));

    expect(wound(left)).toEqual(wound(roguesTurn));
    expect(snapshotRoundTrip(left)).toEqual(snapshotBattle(left));
    for (const asked of [pending, dropping])
      expect(pendingHolesRoundTrip(asked)).toEqual(
        battleResolutionHolesForTest(asked),
      );
    expect(
      hitPoints(requireResolved(start([lossRoll(pending, 2)])).state),
    ).toEqual([1, 0]);
  });

  test("what depends on the devil ends when it leaves the battle", () => {
    const activated = activatedMultiattack(beardedDevil());
    const hit = afterGlaive(
      battleAfterAttack({ state: activated, attackName: "Beard" }),
    );
    const left = removeBattleCombatantsRight({
      state: afterTurnOf(fightersTurn(hit, 1), fighterId),
      combatantIds: [goblinId],
    });

    expect(combatantHasCondition(hit, "poisoned")).toBe(true);
    expect(combatantHasCondition(left, "poisoned")).toBe(false);
    expect(isWounded(left)).toBe(true);
  });
});

describe("battle runtime: closing a wound", () => {
  test("it closes after 1 minute", () => {
    const hit = afterGlaive(beardedDevil());
    const nineRounds = Array.from({ length: 9 }).reduce<BattleState>(
      (state) => toDevilsTurn(fightersTurn(state, 1)),
      hit,
    );
    const minute = toDevilsTurn(fightersTurn(nineRounds, 1));

    expect(isWounded(nineRounds)).toBe(true);
    expect(isWounded(minute)).toBe(false);
    expectNoLoss(minute);
  });

  test("a spell that restores Hit Points closes it", () => {
    const hit = fightersTurn(
      afterGlaive(
        beardedDevil({
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("healing_word")],
          }),
        }),
      ),
      5,
    );
    const healed = afterHealingWord(hit);

    expect(hpLost(hit, healed)).toBeLessThan(0);
    expect(isWounded(healed)).toBe(false);
    expect(isWounded(afterHealingWord(withHitPoints(hit, { hp: 200 })))).toBe(
      true,
    );
  });

  test("a spell's drained Hit Points close it", () => {
    const hit = afterGlaive(beardedDevil());

    expect(
      isWounded(
        applyLinkedSpellSelfHealing(hit, {
          casterId: fighterId,
          dealtDamage: 10,
        }),
      ),
    ).toBe(false);
  });

  test("healing from anything but a spell leaves it open", () => {
    const state = afterGlaive(beardedDevil());
    const wounded = requireCombatant(state, fighterId);

    expect(woundEffects(applyHpHealing(state, wounded, 5))).toHaveLength(1);
    expect(woundEffects(applySpellHpHealing(state, wounded, 5))).toEqual([]);
  });
});

/** The battle once the fighter has cast Healing Word on itself. */
const afterHealingWord = (state: BattleState): BattleState => {
  const act = discoverBattleActCandidates(state).find(
    ({ subject }) => subject.tag === "bonusActionSpell",
  );
  if (act === undefined) throw new Error("Expected Healing Word.");
  const { subject } = act;
  const target = targetFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    fighterId,
  );
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [target] }),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [target, damageRollFillWithGroups(roll, [[2, 2]])],
    }),
  ).state;
};

/** The battle once the devil has taken its Multiattack action. */
const activatedMultiattack = (state: BattleState): BattleState => {
  const multiattack = discoverBattleActCandidates(state).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "multiattack",
  )?.subject;
  if (multiattack === undefined) throw new Error("Expected Multiattack.");
  return requireResolved(
    resolveBattleSubject({ state, subject: multiattack, fills: [] }),
  ).state;
};

const stanchActs = (state: BattleState) =>
  discoverBattleActCandidates(state).flatMap(({ subject, initialHoles }) =>
    subject.tag === "action" && subject.action === "stanchWound"
      ? [{ subject, hole: findHole(initialHoles, "abilityCheck") }]
      : [],
  );

/** The current actor's action to stanch the fighter's wound. */
const stanched = (
  state: BattleState,
  total: number,
  stancherWithin5Feet?: CombatantId,
) => {
  const [act] = stanchActs(state);
  if (act === undefined) throw new Error("Expected Stanch Wound.");
  const { subject, hole } = act;
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      abilityCheckFill(
        hole,
        total,
        stancherWithin5Feet === undefined
          ? undefined
          : [
              {
                kind: "woundStancherWithin5Feet",
                actorId: stancherWithin5Feet,
                targetId: fighterId,
              },
            ],
      ),
    ],
  });
};

describe("battle runtime: stanching a wound", () => {
  test("the wounded creature stanches its wound with an action", () => {
    const turn = fightersTurn(afterGlaive(beardedDevil()), 5);
    const [act] = stanchActs(turn);
    const failed = requireResolved(stanched(turn, STANCH_DC - 1)).state;
    const closed = requireResolved(stanched(turn, STANCH_DC)).state;

    expect(act).toMatchObject({
      subject: {
        actorId: fighterId,
        targetId: fighterId,
        effectRef: wound(turn).effectRef,
      },
      hole: { ability: "wis", skill: "medicine", dc: STANCH_DC },
    });
    expect(
      requireHole(
        resolveBattleSubject({
          state: turn,
          subject: act?.subject ?? attackSubject(turn, GLAIVE),
          fills: [],
        }),
        "abilityCheck",
      ),
    ).toEqual(act?.hole);
    expect(isWounded(failed)).toBe(true);
    expect(stanchActs(failed)).toEqual([]);
    expect(isWounded(closed)).toBe(false);
    expect(stanchActs(closed)).toEqual([]);
    expect(
      discoverBattleActCandidates(closed).some(
        ({ subject }) => subject.tag === "action" && subject.action === "dodge",
      ),
    ).toBe(false);
    expectNoLoss(toDevilsTurn(closed));
  });

  test("Action Surge's action stanches it too, but not an action limited to a list", () => {
    const turn = fightersTurn(
      afterGlaive(beardedDevil({ resources: [actionSurgeResource()] })),
      5,
    );
    const dodged = requireResolved(
      resolveBattleSubject({
        state: turn,
        subject: { tag: "action", actorId: fighterId, action: "dodge" },
        fills: [],
      }),
    ).state;
    const surge = discoverBattleActCandidates(dodged).find(
      ({ subject }) => subject.tag === "unitFeature",
    );
    if (surge === undefined) throw new Error("Expected Action Surge.");
    const surged = requireResolved(
      resolveBattleSubject({
        state: dodged,
        subject: surge.subject,
        fills: [],
      }),
    ).state;
    const closed = requireResolved(stanched(surged, STANCH_DC)).state;
    const hasted: BattleState = {
      ...dodged,
      currentTurnResources: {
        ...dodged.currentTurnResources,
        actionResources: [
          {
            kind: "action",
            source: "spellEffect",
            sourceEffectRef: wound(turn).effectRef,
            restriction:
              ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION,
          },
        ],
      },
    };

    expect(stanchActs(dodged)).toEqual([]);
    expect(isWounded(closed)).toBe(false);
    expect(closed.currentTurnResources.actionResources).toEqual([]);
    expect(stanchActs(hasted)).toEqual([]);
    expect(
      discoverBattleActCandidates(hasted).some(
        ({ subject }) =>
          subject.tag === "action" && subject.action === "disengage",
      ),
    ).toBe(true);
  });

  /** The devil's next turn, with the Rogue ready to stanch the wound. */
  const readiedStanch = () => {
    const roguesTurn = afterTurnOf(
      fightersTurn(afterGlaive(beardedDevil()), 5),
      fighterId,
    );
    const subject = {
      tag: "action",
      actorId: rogueId,
      action: "ready",
    } as const;
    const hole = findHole(
      findAct(roguesTurn, subject).initialHoles,
      "readyDeclaration",
    );
    const response = hole.responseChoices.find(
      (choice) =>
        choice.kind === "action" &&
        choice.subject.tag === "action" &&
        choice.subject.action === "stanchWound",
    );
    if (response === undefined) throw new Error("Expected Stanch Wound.");
    const readied = requireResolved(
      resolveBattleSubject({
        state: roguesTurn,
        subject,
        fills: [
          readyDeclarationFillForTest(hole, "the devil moves away", response),
        ],
      }),
    ).state;
    return afterTurnOf(readied, rogueId);
  };

  test("a readied action to stanch it is saved with the wound still open", () => {
    const state = readiedStanch();

    expect(state.readiedResponses.has(rogueId)).toBe(true);
    expect(snapshotRoundTrip(state)).toEqual(snapshotBattle(state));
  });

  test.each([
    [
      "the wound has closed",
      (state: BattleState) =>
        requireResolved(stanched(fightersTurn(state, 5), STANCH_DC)).state,
    ],
    [
      "the wounded creature has left the battle",
      (state: BattleState) =>
        removeBattleCombatantsRight({ state, combatantIds: [fighterId] }),
    ],
  ])(
    "a battle with that action held is saved after %s, and the action does nothing",
    (_case, change) => {
      const state = change(readiedStanch());

      expect(isWounded(state)).toBe(false);
      expect(state.readiedResponses.has(rogueId)).toBe(true);
      expect(snapshotRoundTrip(state)).toEqual(snapshotBattle(state));
    },
  );

  test("releasing it after the wound has closed is refused, and declining it goes on", () => {
    const closed = requireResolved(
      stanched(fightersTurn(readiedStanch(), 5), STANCH_DC),
    ).state;
    const reported = resolveBattleSubject({
      state: closed,
      subject: {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "reportReadyTrigger",
        readiedActorId: rogueId,
      },
      fills: [],
    });
    const decision = requireHole(reported, "interruptDecision");
    if (reported.tag !== "needsHoles") throw new Error("Expected a decision.");
    const answered = (choice: Parameters<typeof interruptDecisionFill>[1]) =>
      resolveBattleInterrupt({
        state: reported.state,
        fill: interruptDecisionFill(decision, choice),
      });

    expect(
      answered({
        kind: "resolve",
        responderId: rogueId,
        choice: { kind: "releaseReadiedAction", fills: [] },
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(
      requireResolved(answered({ kind: "decline", responderId: rogueId })).tag,
    ).toBe("resolved");
  });

  test("another creature must be within 5 feet, by the table's word", () => {
    const turn = afterTurnOf(
      fightersTurn(afterGlaive(beardedDevil()), 5),
      fighterId,
    );

    expect(stanchActs(turn)).toMatchObject([
      {
        hole: {
          helperReachRequest: {
            kind: "woundStancherWithin5Feet",
            actorId: rogueId,
            targetId: fighterId,
          },
        },
      },
    ]);
    for (const claimant of [undefined, goblinId]) {
      expect(stanched(turn, 20, claimant)).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
      });
    }
    expect(
      isWounded(requireResolved(stanched(turn, STANCH_DC, rogueId)).state),
    ).toBe(false);
    expect(
      isWounded(requireResolved(stanched(turn, STANCH_DC - 1, rogueId)).state),
    ).toBe(true);
  });

  test("the fill that names the stancher survives its codec", () => {
    const turn = afterTurnOf(
      fightersTurn(afterGlaive(beardedDevil()), 5),
      fighterId,
    );
    const [act] = stanchActs(turn);
    if (act === undefined) throw new Error("Expected Stanch Wound.");
    const fill = abilityCheckFill(act.hole, 15, [
      {
        kind: "woundStancherWithin5Feet",
        actorId: rogueId,
        targetId: fighterId,
      },
    ]);

    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });

  test("a dead creature's wound can't be stanched, but a dying one's can", () => {
    const turn = afterTurnOf(
      fightersTurn(afterGlaive(beardedDevil()), 5),
      fighterId,
    );
    const [act] = stanchActs(turn);
    if (act === undefined) throw new Error("Expected Stanch Wound.");
    const dying = withHitPoints(turn, { hp: 0 });
    const dead: BattleState = {
      ...dying,
      combatants: new Map(dying.combatants).set(fighterId, {
        ...requireCombatant(dying, fighterId),
        zeroHpLifecycle: {
          policy: "usesDeathSavingThrows",
          deathSaves: { tag: "dead" },
        },
      }),
    };

    expect(isWounded(dead)).toBe(true);
    expect(stanchActs(dead)).toEqual([]);
    expect(
      resolveBattleSubject({
        state: dead,
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(stanchActs(dying)).toHaveLength(1);
  });

  test("a closed wound can't be stanched, nor one without an action", () => {
    const turn = fightersTurn(afterGlaive(beardedDevil()), 5);
    const [act] = stanchActs(turn);
    if (act === undefined) throw new Error("Expected Stanch Wound.");

    for (const state of [
      requireResolved(stanched(turn, STANCH_DC)).state,
      requireResolved(stanched(turn, STANCH_DC - 1)).state,
    ]) {
      expect(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [abilityCheckFill(act.hole, 15)],
        }).tag,
      ).toBe("invalid");
    }
  });
});

describe("battle runtime: the Bearded Devil's Multiattack", () => {
  test("gives one Beard and one Infernal Glaive", () => {
    const start = beardedDevil();
    const activated = activatedMultiattack(start);
    const after = afterGlaive(
      battleAfterAttack({ state: activated, attackName: "Beard" }),
    );

    expect(hpLost(start, after)).toBe(7 + GLAIVE_DAMAGE);
    expect(combatantHasCondition(after, "poisoned")).toBe(true);
    // Beard keeps Hit Points from being restored, so a spell can't close it.
    expect(
      woundEffects(
        applySpellHpHealing(after, requireCombatant(after, fighterId), 5),
      ),
    ).toHaveLength(1);
  });
});
