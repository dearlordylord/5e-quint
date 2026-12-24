// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.BURNING_ON_HIT
// RAW: .references/srd-5.2.1/rules-glossary.md, "Burning [Hazard]": "A burning
// creature or object takes 1d4 Fire damage at the start of each of its turns. As
// an action, you can extinguish fire on yourself by giving yourself the Prone
// condition and rolling on the ground. The fire also goes out if it is doused,
// submerged, or suffocated."
import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Hp } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { creatureIsBurning } from "./battle-reducer/burning.ts";
import {
  actionSurgeResource,
  attackRollFill,
  battleId,
  battleObjectId,
  battleResolutionHolesForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  goblinId,
  removeBattleCombatantsRight,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
} from "./battle-runtime.test-support.ts";
import {
  BattleFillSchema,
  combatantId,
  discoverBattleActCandidates,
  snapshotBattle,
  type BattleFill,
  type BattleObjectFlammability,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  afterMultiattack,
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  combatantHasCondition,
  concentrates,
  concentrating,
  HIT,
  hpLost,
  MISS,
  monster,
  pendingHolesRoundTrip,
  snapshotRoundTrip,
  withImmunityTo,
} from "./stat-block-attack-rider.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const BURN = "Burn";
const TOUCH = "Touch";
const HURL_FLAME = "Hurl Flame";
type Attacker = "fire_elemental" | "magmin" | "barbed_devil" | "horned_devil";
const BURN_DAMAGE = 10;
const magminId = combatantId("magmin");
const objectId = battleObjectId("tapestry");

/** The monster, then the fighter it attacks, then a Magmin. */
const battle = (
  attacker: Attacker = "fire_elemental",
  fighter: Partial<Parameters<typeof characterSeed>[0]> = {},
): BattleState =>
  startBattleRight({
    battleId: battleId("battle-burning"),
    combatants: [
      monster(attacker, goblinId, 20),
      characterSeed({
        initiative: 10,
        currentHp: 200,
        maxHp: 200,
        ...fighter,
      }),
      monster("magmin", magminId, 5),
    ],
  });

const burnt = (state: BattleState = battle()): BattleState =>
  battleAfterAttack({ state, attackName: BURN });

const isBurning = (state: BattleState, creatureId: CombatantId = fighterId) =>
  creatureIsBurning(state.combatants.get(creatureId));

const fireRoll = (asked: BattleResolutionResult, rolled: number) =>
  damageRollFillWithGroups(requireHole(asked, "rolledDice"), [[rolled]]);

/** The start of the burning fighter's turn, up to and with its fire's roll. */
const rolledFire = (state: BattleState, rolled: number) => {
  const fills = [fireRoll(endTurn({ state, actorId: goblinId }), rolled)];
  return { fills, result: endTurn({ state, actorId: goblinId, fills }) };
};

const fightersTurn = (state: BattleState, rolled: number): BattleState =>
  requireResolved(rolledFire(state, rolled).result).state;

const afterTurnOf = (state: BattleState, actorId: CombatantId): BattleState =>
  requireResolved(endTurn({ state, actorId })).state;

const toMonstersTurn = (state: BattleState): BattleState =>
  afterTurnOf(afterTurnOf(state, fighterId), magminId);

const burningEffects = (state: BattleState) =>
  requireCombatant(state, fighterId).activeEffects.filter(
    ({ kind }) => kind === "burning",
  );

const offers = (
  state: BattleState,
  name: "extinguishFire" | "endBurningForEnvironment",
) =>
  discoverBattleActCandidates(state).flatMap(({ subject }) =>
    (subject.tag === "action" && subject.action === name) ||
    (subject.tag === "runtimeCommand" && subject.command === name)
      ? [subject]
      : [],
  );

const done = (
  state: BattleState,
  name: "extinguishFire" | "endBurningForEnvironment",
): BattleState => {
  const [subject] = offers(state, name);
  if (subject === undefined) throw new Error(`Expected ${name}.`);
  return requireResolved(resolveBattleSubject({ state, subject, fills: [] }))
    .state;
};

describe("battle runtime: a hit that starts a fire", () => {
  test.each([
    ["fire_elemental", BURN, BURN_DAMAGE],
    ["magmin", TOUCH, 7],
  ] as const)(
    "the %s's %s sets its target on fire",
    (attacker, attackName, damage) => {
      const state = battle(attacker);
      const hit = battleAfterAttack({ state, attackName });

      expect(hpLost(state, hit)).toBe(damage);
      expect(burningEffects(hit)).toMatchObject([
        {
          sourceCombatantId: goblinId,
          sourceProcedureRef: attackSubject(state, attackName).procedureRef,
          expiresAt: { kind: "untilExtinguished" },
        },
      ]);
      expect(snapshotRoundTrip(hit)).toEqual(snapshotBattle(hit));
    },
  );

  test.each([
    ["barbed_devil", 17],
    ["horned_devil", 26],
  ] as const)(
    "the %s's Hurl Flame deals its damage and sets no creature on fire",
    (attacker, damage) => {
      const state = battle(attacker);
      const hit = battleAfterAttack({ state, attackName: HURL_FLAME });

      expect(hpLost(state, hit)).toBe(damage);
      expect(burningEffects(hit)).toEqual([]);
      expect(snapshotRoundTrip(hit)).toEqual(snapshotBattle(hit));
    },
  );

  test("a miss starts none", () => {
    expect(
      isBurning(
        battleAfterAttack({ state: battle(), attackName: BURN, roll: MISS }),
      ),
    ).toBe(false);
  });

  test("the Multiattack's second Burn adds damage but no second fire", () => {
    const state = battle();
    const first = burnt(afterMultiattack(state));
    const second = burnt(first);

    expect(hpLost(state, second)).toBe(2 * BURN_DAMAGE);
    expect(burningEffects(second)).toEqual(burningEffects(first));
    expect(burningEffects(second)).toHaveLength(1);
  });

  test("an Opportunity Attack and a readied attack start one too", () => {
    const state = afterTurnOf(battle(), goblinId);

    expect(isBurning(battleAfterOpportunityAttack(state, BURN))).toBe(true);
    expect(isBurning(battleAfterReadiedAttack(state, BURN))).toBe(true);
  });
});

describe("battle runtime: a burning creature's turn", () => {
  test("it takes 1d4 Fire damage at the start of each of its turns", () => {
    const hit = burnt();
    const pending = requireNeedsHoles(
      endTurn({ state: hit, actorId: goblinId }),
    );
    const asked = requireHole(pending, "rolledDice");

    expect(asked).toMatchObject({
      label: "Turn-start damage (1d4)",
      spellTurnStartDamage: {
        targetId: fighterId,
        trigger: { kind: "burning" },
        damage: { expr: { dice: 1, dieSize: 4 }, damageType: "fire" },
      },
    });
    // The damage is no creature's, so the question names none.
    expect(asked).not.toHaveProperty("spellTurnStartDamage.sourceCombatantId");
    expect(pendingHolesRoundTrip(pending)).toEqual([asked]);
    const first = fightersTurn(hit, 3);
    const second = fightersTurn(toMonstersTurn(first), 4);
    expect(hpLost(hit, first)).toBe(3);
    expect(hpLost(hit, second)).toBe(7);
  });

  test("only the fire's own die answers, once", () => {
    const hit = burnt();
    const roll = fireRoll(endTurn({ state: hit, actorId: goblinId }), 2);

    for (const fills of [
      [{ ...roll, value: [{ dieSize: 4, results: [2, 2] }] }],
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

  test("Resistance halves it", () => {
    const hit = burnt();
    const resistant = battleStateWithAllocatedEffectForTest({
      state: hit,
      ownerId: fighterId,
      effect: {
        kind: "damageResistance",
        damageType: "fire",
        sourceProcedureRef: attackSubject(hit, BURN).procedureRef,
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    });

    expect(hpLost(resistant, fightersTurn(resistant, 4))).toBe(2);
  });

  test("a creature immune to Fire damage burns unharmed", () => {
    const state = battle();
    const hit = battleAfterAttack({
      state,
      attackName: BURN,
      targetId: magminId,
    });
    const magminsTurn = afterTurnOf(hit, goblinId);
    const asked = endTurn({ state: magminsTurn, actorId: fighterId });
    const turn = requireResolved(
      endTurn({
        state: magminsTurn,
        actorId: fighterId,
        fills: [fireRoll(asked, 4)],
      }),
    ).state;

    expect(isBurning(turn, magminId)).toBe(true);
    expect(requireCombatant(turn, magminId).hp).toBe(
      requireCombatant(state, magminId).hp,
    );
  });

  test("it is damage: a Concentration saving throw follows", () => {
    const hit = concentrating(burnt(), BURN);
    const { fills, result } = rolledFire(hit, 3);
    const save = requireHole(result, "concentrationSavingThrow");
    const after = (succeeded: boolean) =>
      requireResolved(
        endTurn({
          state: hit,
          actorId: goblinId,
          fills: [...fills, concentrationSavingThrowFill(save, succeeded)],
        }),
      ).state;

    expect(concentrates(after(true))).toBe(true);
    expect(concentrates(after(false))).toBe(false);
  });

  test.each([
    [
      "Charmed until the monster or its allies damage it stays Charmed",
      {
        kind: "escape",
        escape: { kind: "targetDamagedByCasterOrAlly" },
      },
      true,
    ],
    ["Charmed until it takes any damage doesn't", { kind: "anyDamage" }, false],
  ] as const)(
    "the damage is no creature's: one that is %s",
    (_name, end, staysCharmed) => {
      const hit = burnt();
      const charmed = battleStateWithAllocatedEffectForTest({
        state: hit,
        ownerId: fighterId,
        effect: {
          kind: "condition",
          sourceProcedureRef: attackSubject(hit, BURN).procedureRef,
          sourceCombatantId: goblinId,
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
          conditions: ["charmed"],
          end,
          turnStartDamage: null,
          turnRestriction: null,
          speed: null,
        },
      });

      expect(
        requireCombatant(
          fightersTurn(charmed, 3),
          fighterId,
        ).activeEffects.some(({ kind }) => kind === "condition"),
      ).toBe(staysCharmed);
    },
  );

  test("at 0 Hit Points the fire causes a Death Saving Throw failure", () => {
    const down = toMonstersTurn(
      fightersTurn(burnt(battle("fire_elemental", { currentHp: 12 })), 4),
    );
    expect(requireCombatant(down, fighterId).hp).toBe(0);
    expect(isBurning(down)).toBe(true);

    expect(
      battleResolutionHolesForTest(
        requireNeedsHoles(endTurn({ state: down, actorId: goblinId })),
      ).map(({ kind }) => kind),
    ).toEqual(["startTurnOccurrenceOrder"]);
  });

  test("the fire outlasts the monster that started it", () => {
    const hit = burnt();
    const elemental = requireCombatant(hit, goblinId);
    const alone = {
      ...hit,
      combatants: new Map(hit.combatants).set(goblinId, {
        ...elemental,
        hp: Hp(0),
        positiveHpUnconscious: null,
      }),
    };

    expect(hpLost(hit, fightersTurn(alone, 4))).toBe(4);
  });

  test("the fire outlasts that monster's place in the battle", () => {
    const magminsTurn = afterTurnOf(fightersTurn(burnt(), 3), fighterId);
    const left = removeBattleCombatantsRight({
      state: magminsTurn,
      combatantIds: [goblinId],
    });
    const pending = requireNeedsHoles(
      endTurn({ state: left, actorId: magminId }),
    );
    const fills = [fireRoll(pending, 4)];

    expect(burningEffects(left)).toEqual(burningEffects(magminsTurn));
    expect(snapshotRoundTrip(left)).toEqual(snapshotBattle(left));
    expect(pendingHolesRoundTrip(pending)).toEqual([
      requireHole(pending, "rolledDice"),
    ]);
    expect(
      hpLost(
        left,
        requireResolved(endTurn({ state: left, actorId: magminId, fills }))
          .state,
      ),
    ).toBe(4);
  });
});

describe("battle runtime: extinguishing a fire", () => {
  test("the burning creature's action puts it out and leaves it Prone", () => {
    const turn = fightersTurn(burnt(), 3);
    const [subject] = offers(turn, "extinguishFire");
    const out = done(turn, "extinguishFire");

    expect(subject).toEqual({
      tag: "action",
      actorId: fighterId,
      action: "extinguishFire",
    });
    expect(isBurning(out)).toBe(false);
    expect(combatantHasCondition(out, "prone")).toBe(true);
    expect(
      discoverBattleActCandidates(out).some(
        ({ subject }) => subject.tag === "action" && subject.action === "dodge",
      ),
    ).toBe(false);
    expect(hpLost(turn, afterTurnOf(toMonstersTurn(out), goblinId))).toBe(0);
  });

  test("a creature that is already Prone can roll the fire out", () => {
    const turn = fightersTurn(burnt(), 3);
    const prone = requireResolved(
      resolveBattleSubject({
        state: turn,
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "dropProne",
        },
        fills: [],
      }),
    ).state;
    const out = done(prone, "extinguishFire");

    expect(isBurning(out)).toBe(false);
    expect(combatantHasCondition(out, "prone")).toBe(true);
  });

  test("a creature that can't have the Prone condition can't", () => {
    const turn = fightersTurn(withImmunityTo(burnt(), BURN, "prone"), 3);
    const [subject] = offers(fightersTurn(burnt(), 3), "extinguishFire");
    if (subject === undefined) throw new Error("Expected extinguishFire.");

    expect(offers(turn, "extinguishFire")).toEqual([]);
    expect(
      resolveBattleSubject({ state: turn, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("it takes the action, and only a burning creature has it", () => {
    const turn = fightersTurn(burnt(), 3);
    const out = done(turn, "extinguishFire");
    const [subject] = offers(turn, "extinguishFire");
    if (subject === undefined) throw new Error("Expected extinguishFire.");
    const dodged = requireResolved(
      resolveBattleSubject({
        state: turn,
        subject: { tag: "action", actorId: fighterId, action: "dodge" },
        fills: [],
      }),
    ).state;

    expect(offers(dodged, "extinguishFire")).toEqual([]);
    expect(offers(out, "extinguishFire")).toEqual([]);
    for (const state of [dodged, out]) {
      expect(resolveBattleSubject({ state, subject, fills: [] }).tag).toBe(
        "invalid",
      );
    }
  });

  test("Action Surge's action puts it out too", () => {
    const turn = fightersTurn(
      burnt(battle("fire_elemental", { resources: [actionSurgeResource()] })),
      3,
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
    const out = done(surged, "extinguishFire");

    expect(offers(dodged, "extinguishFire")).toEqual([]);
    expect(isBurning(out)).toBe(false);
    expect(out.currentTurnResources.actionResources).toEqual([]);
  });

  test("it asks for nothing, so it takes no fills", () => {
    const hit = burnt();
    const roll = fireRoll(endTurn({ state: hit, actorId: goblinId }), 2);
    const turn = fightersTurn(hit, 2);

    for (const name of [
      "extinguishFire",
      "endBurningForEnvironment",
    ] as const) {
      const [subject] = offers(turn, name);
      if (subject === undefined) throw new Error(`Expected ${name}.`);
      expect(
        resolveBattleSubject({ state: turn, subject, fills: [roll] }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test("the table can rule that it goes out, on any turn and at no cost", () => {
    const hit = burnt();
    const [subject] = offers(hit, "endBurningForEnvironment");
    if (subject === undefined) throw new Error("Expected the table's ruling.");
    const out = done(hit, "endBurningForEnvironment");

    expect(subject).toMatchObject({ actorId: goblinId, targetId: fighterId });
    expect(isBurning(out)).toBe(false);
    expect(combatantHasCondition(out, "prone")).toBe(false);
    expect(out.currentTurnResources).toEqual(hit.currentTurnResources);
    expect(offers(out, "endBurningForEnvironment")).toEqual([]);
    expect(
      resolveBattleSubject({ state: out, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("the table isn't asked about a dead creature's fire", () => {
    const hit = battleAfterAttack({
      state: battle(),
      attackName: BURN,
      targetId: magminId,
    });
    const [subject] = offers(hit, "endBurningForEnvironment");
    if (subject === undefined) throw new Error("Expected the table's ruling.");
    const dead = {
      ...hit,
      combatants: new Map(hit.combatants).set(magminId, {
        ...requireCombatant(hit, magminId),
        hp: Hp(0),
        positiveHpUnconscious: null,
      }),
    };

    expect(offers(dead, "endBurningForEnvironment")).toEqual([]);
    expect(
      resolveBattleSubject({ state: dead, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });
});

/** The attack on the tapestry, up to and with its attack roll. */
const attackOnObject = (
  attacker: Attacker,
  attackName: string,
  flammability: BattleObjectFlammability | undefined,
  roll: typeof HIT | typeof MISS = HIT,
) => {
  const state = battle(attacker);
  const subject = attackSubject(state, attackName);
  const target = {
    kind: "objectTargetChoice",
    holeId: attackTargetHole(state, attackName).holeId,
    value: objectId,
    spatialFacts: [
      {
        kind: "attackObjectTarget",
        actorId: goblinId,
        objectId,
        range:
          attackName === HURL_FLAME
            ? {
                kind: "rangedRange",
                band: "normal",
                enemyWithin5FeetCanSeeAttacker: false,
              }
            : { kind: "meleeReach" },
        attackerCanSeeObject: true,
        cover: "none",
        armorClass: armorClass(11),
        damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
        ...(flammability === undefined ? {} : { flammability }),
      },
    ],
  } as const satisfies BattleFill;
  const asked = resolveBattleSubject({ state, subject, fills: [target] });
  return asked.tag === "needsHoles"
    ? {
        target,
        result: resolveBattleSubject({
          state,
          subject,
          fills: [
            target,
            attackRollFill(requireHole(asked, "attackRoll"), roll),
          ],
        }),
      }
    : { target, result: asked };
};

const ignitions = (result: BattleResolutionResult) =>
  requireResolved(result).objectIgnitions;

describe("battle runtime: setting an object on fire", () => {
  test("the attack asks whether the object can burn", () => {
    expect(attackTargetHole(battle(), BURN).attack).toMatchObject({
      acceptsObjectTarget: true,
      requiresObjectFlammability: true,
    });
    expect(
      attackOnObject("fire_elemental", BURN, undefined).result,
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test.each([
    ["fire_elemental", BURN, "flammableUnattended", true],
    ["fire_elemental", BURN, "flammableWornOrCarried", true],
    ["magmin", TOUCH, "flammableUnattended", true],
    ["magmin", TOUCH, "flammableWornOrCarried", false],
    ["barbed_devil", HURL_FLAME, "flammableUnattended", true],
    ["barbed_devil", HURL_FLAME, "flammableWornOrCarried", false],
    ["horned_devil", HURL_FLAME, "flammableUnattended", true],
    ["horned_devil", HURL_FLAME, "notFlammable", false],
  ] as const)(
    "the %s's %s on an object that is %s: burning %s",
    (attacker, attackName, kind, burns) => {
      const { target, result } = attackOnObject(attacker, attackName, { kind });

      expect(requireResolved(result).objectDamages).toHaveLength(1);
      expect(ignitions(result)).toEqual(
        burns
          ? [
              {
                kind: "startsBurning",
                objectId,
                sourceCombatantId: goblinId,
                sourceProcedureRef: attackSubject(battle(attacker), attackName)
                  .procedureRef,
              },
            ]
          : undefined,
      );
      expect(
        Schema.decodeUnknownSync(BattleFillSchema)(
          Schema.encodeSync(BattleFillSchema)(target),
        ),
      ).toEqual(target);
    },
  );

  test("a miss, or an object that isn't flammable, starts no fire", () => {
    expect(
      ignitions(
        attackOnObject("fire_elemental", BURN, { kind: "notFlammable" }).result,
      ),
    ).toBeUndefined();
    expect(
      ignitions(
        attackOnObject(
          "fire_elemental",
          BURN,
          { kind: "flammableUnattended" },
          MISS,
        ).result,
      ),
    ).toBeUndefined();
  });
});
