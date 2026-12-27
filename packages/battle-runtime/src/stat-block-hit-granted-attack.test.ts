// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
// RAW: .references/srd-5.2.1/animals.md, Allosaurus, "Claws": "If the target
// is a Large or smaller creature and the allosaurus moved 30+ feet straight
// toward it immediately before the hit, the target has the Prone condition,
// and the allosaurus can make one Bite attack against it."
import { movementFeet } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { BattleSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  endTurn,
  fighterId,
  goblinId,
  removeBattleCombatantsRight,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  spellRecord,
  startBattleRight,
  statBlockProcedurePresentationsForStateForTest,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  combatantId,
  discoverBattleActCandidates,
  type BattleFill,
  type BattleState,
} from "./index.ts";
import {
  attackSubject,
  attackTargetHole,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleAfterReadiedAttack,
  battleSessionWith,
  battleWith,
  combatantHasCondition,
  HIT,
  hpLost,
  MISS,
  monster,
  monsterHitEffects,
  readBack,
  rolledAttack,
  snapshotRoundTrip,
  withImmunityTo,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";

const CLAWS_DAMAGE = 8;
const BITE_DAMAGE = 15;
const otherId = combatantId("other");

const moved = (feet: number, targetId = fighterId): TargetFact => ({
  kind: "attackerMovedStraightTowardTarget",
  attackerId: goblinId,
  targetId,
  movedFeet: movementFeet(feet),
});

/** The Allosaurus beside the fighter and an Ogre it could attack instead. */
const allosaurus = (options: Parameters<typeof battleWith>[1] = {}) =>
  battleWith("allosaurus", {
    others: [monster("ogre", otherId, 1)],
    ...options,
  });

/** The Allosaurus against a wizard, at the fighter's place, with one spell. */
const againstSpellcaster = (spell: string) =>
  startBattleRight({
    battleId: battleId("battle-hit-granted-attack-spellcaster"),
    combatants: [
      monster("allosaurus", goblinId, 20),
      characterSeed({
        initiative: 10,
        currentHp: 100,
        maxHp: 100,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord(spell)],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      }),
      monster("ogre", otherId, 1),
    ],
  });

const spellProcedureRef = (state: BattleState, procedure: string) => {
  const caster = state.combatants.get(fighterId);
  const binding =
    caster?.origin.kind === "character"
      ? caster.origin.execution.procedureBindings.find(
          ({ procedure: bound }) =>
            bound.kind === "spellInvocation" &&
            bound.execution.procedure === procedure,
        )
      : undefined;
  if (binding === undefined) throw new Error(`Expected ${procedure}.`);
  return binding.procedureRef;
};

/** The battle after Claws that the table lets kill the creature they hit. */
const afterKillingClaws = (state: BattleState) => {
  const { subject, fills, result } = rolledAttack({
    state,
    attackName: "Claws",
    facts: [moved(30)],
    notation: "static",
  });
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...fills,
        attackDamageDispositionFill(
          requireHole(result, "attackDamageDisposition"),
          { kind: "ordinaryDamage" },
        ),
      ],
    }),
  ).state;
};

/** The Allosaurus against a wizard's bat, which is at the fighter's place. */
const againstFamiliar = (): BattleState => {
  const state = startBattleRight({
    battleId: battleId("battle-hit-granted-attack-familiar"),
    combatants: [
      monster("allosaurus", goblinId, 20),
      characterSeed({ combatantId: wizardId, initiative: 10 }),
      monster("bat", fighterId, 5),
    ],
  });
  return {
    ...state,
    companions: new Map([
      [
        wizardId,
        {
          status: "present",
          formAccess: "spawnedCompanion",
          ownerId: wizardId,
          identity: { tag: "battleOnly" },
          protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
          creatureTypeOverride: "fey",
          combatantId: fighterId,
          placement: { kind: "unoccupiedSpaceWithinSpellRange" },
        },
      ],
    ]),
  };
};

const grantedAttacks = (state: BattleState) =>
  state.currentTurnResources.actionResources.filter(
    ({ source }) => source === "statBlockHitGrantedAttack",
  );

const afterClaws = (
  state: BattleState,
  options: Partial<Parameters<typeof rolledAttack>[0]> = {},
) =>
  battleAfterAttack({
    state,
    attackName: "Claws",
    facts: [moved(30)],
    ...options,
  });

/** What every attack offers while the turn has an action for it. */
const ANY_ATTACK = {
  Bite: [fighterId, otherId],
  Claws: [fighterId, otherId],
  "Unarmed Strike": [fighterId, otherId],
};

/** Each attack the Allosaurus is offered, with the creatures it can target. */
const offeredAttacks = (state: BattleState) => {
  const names = new Map<string, string>(
    statBlockProcedurePresentationsForStateForTest(state, goblinId).flatMap(
      (presentation) =>
        "name" in presentation
          ? [[presentation.procedureRef, presentation.name] as const]
          : [],
    ),
  );
  return Object.fromEntries(
    discoverBattleActCandidates(state).flatMap(({ subject, initialHoles }) => {
      const hole = initialHoles.find(({ kind }) => kind === "targetChoice");
      const name =
        subject.tag === "action" && subject.action === "attack"
          ? names.get(subject.procedureRef)
          : undefined;
      return name !== undefined && hole?.kind === "targetChoice"
        ? [[name, hole.choices]]
        : [];
    }),
  );
};

const biteAt = (state: BattleState, targetId = fighterId) =>
  rolledAttack({
    state,
    attackName: "Bite",
    targetId,
    notation: "static",
  }).result;

/** The Prone target gives the Bite Advantage. */
const biteProne = (state: BattleState, roll: typeof HIT | typeof MISS = HIT) =>
  battleAfterAttack({
    state,
    attackName: "Bite",
    roll: { ...roll, rollMode: "advantage" },
  });

describe("battle runtime: an attack a Stat Block hit grants", () => {
  test("Claws after 30 feet straight knock the target Prone and offer a Bite against it alone", () => {
    const state = allosaurus();
    expect(offeredAttacks(state)).toEqual(ANY_ATTACK);

    const clawed = afterClaws(state);
    expect(hpLost(state, clawed)).toBe(CLAWS_DAMAGE);
    expect(combatantHasCondition(clawed, "prone")).toBe(true);
    expect(offeredAttacks(clawed)).toEqual({ Bite: [fighterId] });
    // The Bite accepts objects when it takes the action.
    expect(attackTargetHole(state, "Bite").attack?.acceptsObjectTarget).toBe(
      true,
    );
    expect(
      attackTargetHole(clawed, "Bite").attack?.acceptsObjectTarget,
    ).toBeUndefined();
  });

  test.each([
    ["hits", HIT, BITE_DAMAGE],
    ["misses", MISS, 0],
  ])("a Bite that %s is made once", (_outcome, roll, damage) => {
    const clawed = afterClaws(allosaurus());
    const bitten = biteProne(clawed, roll);

    expect(hpLost(clawed, bitten)).toBe(damage);
    expect(offeredAttacks(bitten)).toEqual({});
    expect(
      resolveBattleSubject({
        state: bitten,
        subject: attackSubject(clawed, "Bite"),
        fills: [],
      }).tag,
    ).toBe("invalid");
  });

  test.each([
    ["a move of 29 feet", { facts: [moved(29)] }],
    ["no stated move", { facts: [] }],
    ["a miss", { roll: MISS }],
  ])("Claws after %s grant nothing", (_case, options) => {
    const clawed = afterClaws(allosaurus(), options);

    expect(combatantHasCondition(clawed, "prone")).toBe(false);
    expect(offeredAttacks(clawed)).toEqual({});
  });

  test("Claws with a move toward another creature are refused with the target", () => {
    expect(() =>
      afterClaws(allosaurus(), { facts: [moved(30, otherId)] }),
    ).toThrow(
      "A straight movement fact must name the attack's attacker and target.",
    );
  });

  test("a Huge target is neither knocked Prone nor bitten", () => {
    const clawed = afterClaws(allosaurus({ target: "mammoth" }));

    expect(combatantHasCondition(clawed, "prone")).toBe(false);
    expect(offeredAttacks(clawed)).toEqual({});
  });

  test("a target immune to Prone can still be bitten", () => {
    const start = allosaurus();
    const clawed = afterClaws(withImmunityTo(start, "Claws", "prone"));

    expect(combatantHasCondition(clawed, "prone")).toBe(false);
    expect(offeredAttacks(clawed)).toEqual({ Bite: [fighterId] });
    expect(requireResolved(biteAt(clawed)).tag).toBe("resolved");
  });

  test("the Bite can't be made against another creature", () => {
    const clawed = afterClaws(allosaurus());

    expect(attackTargetHole(clawed, "Bite").choices).toEqual([fighterId]);
    const subject = attackSubject(clawed, "Bite");
    expect(
      resolveBattleSubject({
        state: clawed,
        subject,
        fills: [
          attackTargetFill(
            requireHole(
              resolveBattleSubject({ state: clawed, subject, fills: [] }),
              "targetChoice",
            ),
            goblinId,
            otherId,
          ),
        ],
      }).tag,
    ).toBe("invalid");
  });

  test("a creature the Claws killed can't be bitten", () => {
    const clawed = afterKillingClaws(allosaurus({ target: "commoner" }));

    expect(offeredAttacks(clawed)).toEqual({});
    expect(snapshotRoundTrip(clawed)).toEqual(snapshotBattle(clawed));
  });

  test.each([
    [
      "is a familiar that disappears at 0 Hit Points",
      () => afterKillingClaws(againstFamiliar()),
    ],
    [
      "is taken off the roster by the table",
      () =>
        removeBattleCombatantsRight({
          state: afterClaws(allosaurus()),
          combatantIds: [fighterId],
        }),
    ],
  ])("the Bite is gone when its target %s", (_case, targetLeaves) => {
    const left = targetLeaves();

    expect(left.combatants.has(fighterId)).toBe(false);
    expect(grantedAttacks(left)).toEqual([]);
    expect(snapshotRoundTrip(left)).toEqual(snapshotBattle(left));
  });

  test("the Bite stays when another creature leaves the battle", () => {
    const left = removeBattleCombatantsRight({
      state: afterClaws(allosaurus()),
      combatantIds: [otherId],
    });

    expect(offeredAttacks(left)).toEqual({ Bite: [fighterId] });
    expect(snapshotRoundTrip(left)).toEqual(snapshotBattle(left));
  });

  test("the Bite not made is gone after the turn", () => {
    const clawed = afterClaws(allosaurus());
    const next = requireResolved(
      endTurn({ state: clawed, actorId: goblinId }),
    ).state;

    expect(next.currentTurnResources.actionResources).toEqual([
      { kind: "action", source: "turn" },
    ]);
  });

  test("another action the turn still has attacks as usual, and the Bite costs none of it", () => {
    const start = allosaurus();
    const extraAction = {
      kind: "action",
      source: "unit",
      sourceOwnerId: goblinId,
      sourceProcedureRef: battleProcedureExecutionRefForTest("extra-action"),
      restriction: { kind: "none" },
    } as const;
    const clawed = afterClaws({
      ...start,
      currentTurnResources: {
        ...start.currentTurnResources,
        actionResources: [
          ...start.currentTurnResources.actionResources,
          extraAction,
        ],
      },
    });
    expect(offeredAttacks(clawed)).toEqual(ANY_ATTACK);
    const left = (state: BattleState) =>
      state.currentTurnResources.actionResources.map(({ source }) => source);

    // The Claws spent the extra action, and the turn's own is left.
    expect(left(clawed)).toEqual(["turn", "statBlockHitGrantedAttack"]);
    expect(left(biteProne(clawed))).toEqual(["turn"]);
    expect(left(requireResolved(biteAt(clawed, otherId)).state)).toEqual([
      "statBlockHitGrantedAttack",
    ]);
  });

  test("Claws made as a Reaction only knock the target Prone", () => {
    const start = allosaurus({ initiative: 5 });
    const readied = battleAfterReadiedAttack(start, "Claws", [moved(30)]);

    expect(combatantHasCondition(readied, "prone")).toBe(true);
    expect(readied.currentTurnResources.actionResources).toEqual(
      start.currentTurnResources.actionResources,
    );
    const provoked = battleAfterOpportunityAttack(start, "Claws");
    expect(hpLost(start, provoked)).toBe(CLAWS_DAMAGE);
    expect(provoked.currentTurnResources.actionResources).toEqual(
      start.currentTurnResources.actionResources,
    );
  });

  test("a creature that can make only one attack gets no Bite", () => {
    const start = againstSpellcaster("slow");
    const clawed = afterClaws(
      battleStateWithAllocatedEffectForTest({
        state: start,
        ownerId: goblinId,
        effect: {
          kind: "saveGatedTurnConstraintBundle",
          sourceProcedureRef: spellProcedureRef(
            start,
            "saveGatedTurnConstraintBundle",
          ),
          sourceCombatantId: fighterId,
          expiresAt: {
            kind: "concentration",
            combatantId: fighterId,
            durationTicks: elapsedTimeTicks(10),
          },
        },
      }),
    );

    expect(combatantHasCondition(clawed, "prone")).toBe(true);
    expect(offeredAttacks(clawed)).toEqual({});
  });

  test.each([
    ["no move of its own", [], {}],
    ["a move toward it", [moved(30, otherId)], { Bite: [otherId] }],
  ])(
    "Claws that Sanctuary moves to another creature need the move toward that one: %s",
    (_case, movedFacts, offered) => {
      const start = againstSpellcaster("sanctuary");
      const warded = battleStateWithAllocatedEffectForTest({
        state: start,
        ownerId: fighterId,
        effect: {
          kind: "targetingSaveInterdiction",
          sourceProcedureRef: spellProcedureRef(
            start,
            "targetingSaveInterdiction",
          ),
          sourceCombatantId: fighterId,
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
        },
      });
      const subject = attackSubject(warded, "Claws");
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({ state: warded, subject, fills });
      const targetHole = requireHole(resolve([]), "targetChoice");
      const at = (
        targetId: typeof fighterId | typeof otherId,
        facts: readonly ReturnType<typeof moved>[],
      ) => {
        const fill = attackTargetFill(targetHole, goblinId, targetId);
        return {
          ...fill,
          spatialFacts: [...(fill.spatialFacts ?? []), ...facts],
        };
      };
      const target = at(fighterId, [moved(30)]);
      const redirected = [
        target,
        {
          kind: "targetingSaveInterdictionOutcome",
          holeId: requireHole(
            resolve([target]),
            "targetingSaveInterdictionOutcome",
          ).holeId,
          value: {
            succeeded: false,
            withoutRoll: true,
            failedOutcome: {
              kind: "newTarget",
              targetId: otherId,
              spatialFacts: at(otherId, movedFacts).spatialFacts,
              replacementTargetKind: "attackRoll",
            },
          },
        },
      ] as const satisfies readonly BattleFill[];
      const clawed = requireResolved(
        resolve([
          ...redirected,
          attackRollFill(requireHole(resolve(redirected), "attackRoll"), HIT),
        ]),
      ).state;

      expect(hpLost(warded, clawed)).toBe(0);
      expect(clawed.combatants.get(otherId)?.hp).toBe(
        Number(warded.combatants.get(otherId)?.hp) - CLAWS_DAMAGE,
      );
      expect(offeredAttacks(clawed)).toEqual(offered);
    },
  );

  // animals.md, Allosaurus: "can make one Bite attack against it".
  test("a granted Bite at a warded creature has no other target, and is lost", () => {
    const start = againstSpellcaster("sanctuary");
    const clawed = battleStateWithAllocatedEffectForTest({
      state: afterClaws(start),
      ownerId: fighterId,
      effect: {
        kind: "targetingSaveInterdiction",
        sourceProcedureRef: spellProcedureRef(
          start,
          "targetingSaveInterdiction",
        ),
        sourceCombatantId: fighterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    });
    const subject = attackSubject(clawed, "Bite");
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: clawed, subject, fills });
    const targetHole = requireHole(resolve([]), "targetChoice");
    const target = attackTargetFill(targetHole, goblinId, fighterId);
    const ward = requireHole(
      resolve([target]),
      "targetingSaveInterdictionOutcome",
    );
    expect(ward.choices).toEqual([]);
    const answered = (
      failedOutcome: NonNullable<
        Extract<
          BattleFill,
          { readonly kind: "targetingSaveInterdictionOutcome" }
        >["value"]["failedOutcome"]
      >,
    ) =>
      resolve([
        target,
        {
          kind: "targetingSaveInterdictionOutcome",
          holeId: ward.holeId,
          value: { succeeded: false, withoutRoll: true, failedOutcome },
        },
      ]);
    expect(
      answered({
        kind: "newTarget",
        targetId: otherId,
        spatialFacts:
          attackTargetFill(targetHole, goblinId, otherId).spatialFacts ?? [],
        replacementTargetKind: "attackRoll",
      }).tag,
    ).toBe("invalid");

    const lost = requireResolved(answered({ kind: "loseAttackOrSpell" })).state;
    expect(hpLost(clawed, lost)).toBe(0);
    expect(offeredAttacks(lost)).toEqual({});
  });

  test("a snapshot with the Bite still to make reads back unchanged", () => {
    const clawed = afterClaws(allosaurus());

    expect(snapshotRoundTrip(clawed)).toEqual(snapshotBattle(clawed));
  });

  test.each([
    ["the Claws as the attack granted", { attackProcedureRef: "Claws" }],
    ["the Bite as the attack that hit", { sourceProcedureRef: "Bite" }],
    ["a target that isn't in the battle", { targetId: "nobody" }],
  ])("a snapshot with %s is refused", (_case, change) => {
    const clawed = afterClaws(allosaurus());
    const encoded = Schema.encodeSync(BattleSnapshotSchema)(
      snapshotBattle(clawed),
    );
    const changed = Object.fromEntries(
      Object.entries(change).map(([key, value]) => [
        key,
        key === "targetId" ? value : attackSubject(clawed, value).procedureRef,
      ]),
    );
    const decoded = Schema.decodeUnknownResult(BattleSnapshotSchema)({
      ...encoded,
      turn: {
        ...encoded.turn,
        actionResources: encoded.turn.actionResources.map((resource) => ({
          ...resource,
          ...changed,
        })),
      },
    });

    expect(Result.isFailure(decoded)).toBe(true);
  });

  test.each([
    [1, true],
    [0.5, false],
    [0, false],
  ])(
    "a saved battle whose Claws grant attack number %d is restored: %s",
    (grantedAttackProcedureOrdinal, restored) => {
      const session = battleSessionWith("allosaurus");
      const read = readBack(session, session.state, (saved) => {
        for (const effect of monsterHitEffects(saved)) {
          if (effect.kind === "straight_movement_rider") {
            Object.assign(effect, { grantedAttackProcedureOrdinal });
          }
        }
      });

      expect(Result.isSuccess(read)).toBe(restored);
    },
  );
});
