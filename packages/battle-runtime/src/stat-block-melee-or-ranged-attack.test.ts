// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK
import { statBlockId } from "@dnd/shared/game-facts";
import {
  movementFeet,
  PositiveInteger,
  resourceCount,
  type MovementFeet,
} from "@dnd/shared/types";
import { StatBlockProcedureResourceOrdinalSchema } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import {
  attackExecutionSelectionForOption,
  attackExecutionSelectionKey,
} from "./battle-action-options.ts";
import {
  spendAmmunitionForAcceptedAttack,
  spendAmmunitionForAcceptedAttackPendingContinuation,
} from "./battle-ammunition.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { BattleSnapshotSchema } from "./battle-reducer/battle-codecs.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  readyTriggerDescriptionForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleRight,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockProcedurePresentationsForStateForTest,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActCandidates,
  discoverBattleActs,
  initiativeScore,
  snapshotBattle,
  type BattleFill,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import { statBlockAttackDamageSelectionUsesOnlyComponentNotation } from "./stat-block-attack-damage-selection.ts";

type StatBlockAttackSubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "attack" }
>;
type AttackType = "melee" | "ranged";

const statBlockNamed = (slug: string) =>
  assertStatBlockForTest(statBlockCatalog, statBlockId(`stat_block_${slug}`));

/** A monster with a "Melee or Ranged" attack, and a fighter it can target. */
const monsterBattle = (
  slug: string,
  monsterInitiative = 20,
  statBlock = statBlockNamed(slug),
) => {
  return {
    battleId: battleId(`battle-melee-or-ranged-${slug}`),
    combatants: [
      {
        combatantId: goblinId,
        statBlock,
        unitCatalog: unitLibrary,
        initiative: initiativeScore(monsterInitiative),
        ammunitionStocks: [],
        conditions: [],
        // "Medium or Small" monsters: the table picks.
        ...(typeof statBlock.statBlock.size === "string"
          ? {}
          : { size: "medium" as const }),
      },
      characterSeed({ initiative: 10 }),
    ],
  };
};

/** The attacks the monster is equipped for, with rolled damage. */
const readyAttacks = (state: BattleState) => {
  const names = new Map(
    statBlockProcedurePresentationsForStateForTest(state, goblinId).flatMap(
      (presentation) =>
        "name" in presentation
          ? [[presentation.procedureRef, presentation.name] as const]
          : [],
    ),
  );
  return attackActionOptionsForActor(state, goblinId).flatMap((option) => {
    if (option.kind !== "statBlockAttack") return [];
    const selection = attackExecutionSelectionForOption(option);
    return statBlockAttackDamageSelectionUsesOnlyComponentNotation(
      selection.statBlockDamageSelection,
      "rolled",
    )
      ? [{ name: names.get(option.procedureRef), option, selection }]
      : [];
  });
};

/** The types a named attack can be made as now, with the actions left. */
const offeredTypes = (state: BattleState, attackName: string) => {
  const acts = discoverBattleActCandidates(state).flatMap(({ subject }) =>
    subject.tag === "action" &&
    subject.action === "attack" &&
    subject.actorId === goblinId
      ? [attackExecutionSelectionKey(subject)]
      : [],
  );
  return readyAttacks(state).flatMap(({ name, option, selection }) =>
    name === attackName && acts.includes(attackExecutionSelectionKey(selection))
      ? [[option.attack.attackType, selection.statBlockAttackType] as const]
      : [],
  );
};

const BOTH_TYPES = [
  ["melee", "melee"],
  ["ranged", "ranged"],
] as const;

const attackNamed = (
  state: BattleState,
  attackName: string,
  attackType: AttackType,
) => {
  const offered = readyAttacks(state).find(
    ({ name, option }) =>
      name === attackName && option.attack.attackType === attackType,
  );
  if (offered === undefined) {
    throw new Error(`Expected the ${attackType} ${attackName}.`);
  }
  return offered;
};

const attackSubject = (
  state: BattleState,
  attackName: string,
  attackType: AttackType,
): StatBlockAttackSubject => ({
  tag: "action",
  actorId: goblinId,
  action: "attack",
  ...attackNamed(state, attackName, attackType).selection,
});

/** The attack against the fighter, up to its attack roll. */
const attackAt = (
  state: BattleState,
  subject: StatBlockAttackSubject,
  distanceFeet: MovementFeet,
) => {
  const target = attackTargetFill(
    requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    ),
    goblinId,
    fighterId,
    undefined,
    [],
    distanceFeet,
  );
  return {
    target,
    result: resolveBattleSubject({ state, subject, fills: [target] }),
  };
};

const missedAttack = (
  state: BattleState,
  attackName: string,
  attackType: AttackType,
) => {
  const subject = attackSubject(state, attackName, attackType);
  const { target, result } = attackAt(state, subject, movementFeet(5));
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        target,
        attackRollFill(requireHole(result, "attackRoll"), {
          total: 1,
          naturalD20: 1,
        }),
      ],
    }),
  ).state;
};

/** Gives the monster its action back, to attack again on the same turn. */
const withActionRestored = (before: BattleState, after: BattleState) => ({
  ...after,
  currentTurnResources: before.currentTurnResources,
});

const fighterHp = (state: BattleState) =>
  Number(state.combatants.get(fighterId)?.hp);

const thrownWeaponPools = (state: BattleState) => {
  const monster = state.combatants.get(goblinId);
  if (monster?.origin.kind !== "statBlock") {
    throw new Error("Expected the Stat Block monster.");
  }
  return monster.origin.execution.resourcePools.flatMap((pool) =>
    pool.kind === "thrownWeapon"
      ? [{ usesMax: pool.usesMax, usesRemaining: pool.usesRemaining }]
      : [],
  );
};

const withThrownWeaponsLeft = (
  state: BattleState,
  usesRemaining: number,
): BattleState => {
  const monster = state.combatants.get(goblinId);
  if (monster?.origin.kind !== "statBlock") {
    throw new Error("Expected the Stat Block monster.");
  }
  const { execution } = monster.origin;
  return {
    ...state,
    combatants: new Map(state.combatants).set(goblinId, {
      ...monster,
      origin: {
        ...monster.origin,
        execution: {
          ...execution,
          resourcePools: execution.resourcePools.map((pool) =>
            pool.kind === "thrownWeapon"
              ? { ...pool, usesRemaining: resourceCount(usesRemaining) }
              : pool,
          ),
        },
      },
    }),
  };
};

const multiattackSubject = (state: BattleState) => {
  const subject = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "multiattack" &&
      candidate.subject.actorId === goblinId,
  )?.subject;
  if (subject === undefined) throw new Error("Expected Multiattack.");
  return subject;
};

const weaponsLeft = (usesRemaining: number, usesMax: number) => [
  {
    usesMax: resourceCount(usesMax),
    usesRemaining: resourceCount(usesRemaining),
  },
];

describe("battle runtime: Stat Block Melee or Ranged attacks", () => {
  test("the Ogre's Javelin is offered as a melee attack and as a ranged one, its Greatclub only as it is printed", () => {
    const state = startBattleRight(monsterBattle("ogre"));

    expect(offeredTypes(state, "Javelin")).toEqual(BOTH_TYPES);
    expect(offeredTypes(state, "Greatclub")).toEqual([["melee", undefined]]);
  });

  test("each type's act says which it is", () => {
    const session = startBattleSessionRight(monsterBattle("ogre"));
    const summaries = discoverBattleActs(session).flatMap(
      ({ subject, summary }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        summary.includes("Javelin")
          ? [summary]
          : [],
    );

    expect(
      summaries.some((summary) =>
        summary.includes("with Javelin as a melee attack"),
      ),
    ).toBe(true);
    expect(
      summaries.some((summary) =>
        summary.includes("with Javelin as a ranged attack"),
      ),
    ).toBe(true);
  });

  test("the melee type uses the reach, the ranged type the normal and long range", () => {
    const state = startBattleRight(monsterBattle("ogre"));
    const melee = attackSubject(state, "Javelin", "melee");
    const ranged = attackSubject(state, "Javelin", "ranged");
    const rollModeAt = (
      subject: StatBlockAttackSubject,
      distanceFeet: number,
    ) => {
      const { result } = attackAt(state, subject, movementFeet(distanceFeet));
      return result.tag === "needsHoles"
        ? (requireHole(result, "attackRoll").rollMode ?? "normal")
        : result.tag;
    };

    expect(rollModeAt(melee, 5)).toBe("normal");
    expect(rollModeAt(melee, 10)).toBe("invalid");
    expect(rollModeAt(ranged, 30)).toBe("normal");
    expect(rollModeAt(ranged, 120)).toBe("disadvantage");
    expect(rollModeAt(ranged, 125)).toBe("invalid");
  });

  // SRD "Thrown": a thrown Melee weapon keeps its melee attack's ability
  // modifier (ASSUMPTIONS A113). The Guard's Spear fits Strength and Dexterity.
  test("a thrown Spear uses Strength, as it does in melee", () => {
    const state = startBattleRight(monsterBattle("guard"));
    const abilities = (["melee", "ranged"] as const).map(
      (attackType) =>
        attackNamed(state, "Spear", attackType).option.attack.attackAbility,
    );
    expect(abilities).toEqual(["str", "str"]);
  });

  test("a throw uses up one weapon from the Gear entry, hit or miss, and a melee attack none", () => {
    const state = startBattleRight(monsterBattle("ogre"));
    expect(thrownWeaponPools(state)).toEqual(weaponsLeft(3, 3));

    expect(thrownWeaponPools(missedAttack(state, "Javelin", "melee"))).toEqual(
      weaponsLeft(3, 3),
    );
    expect(thrownWeaponPools(missedAttack(state, "Javelin", "ranged"))).toEqual(
      weaponsLeft(2, 3),
    );

    const subject = attackSubject(state, "Javelin", "ranged");
    const { target, result } = attackAt(state, subject, movementFeet(30));
    const roll = attackRollFill(requireHole(result, "attackRoll"), {
      total: 25,
      naturalD20: 15,
    });
    const hit = resolveBattleSubject({ state, subject, fills: [target, roll] });
    if (hit.tag !== "needsHoles") throw new Error("Expected the damage roll.");
    expect(thrownWeaponPools(hit.state)).toEqual(weaponsLeft(2, 3));
    const damaged = requireResolved(
      resolveBattleSubject({
        state: hit.state,
        subject,
        fills: [
          target,
          roll,
          damageRollFillWithGroups(requireHole(hit, "rolledDice"), [[3, 4]]),
        ],
      }),
    );
    expect(thrownWeaponPools(damaged.state)).toEqual(weaponsLeft(2, 3));
  });

  test("a throw waiting on its continuation is paid for once", () => {
    const state = startBattleRight(monsterBattle("ogre"));
    const { option } = attackNamed(state, "Javelin", "ranged");
    const subject = attackSubject(state, "Javelin", "ranged");
    const attack = { actorId: goblinId, attack: option } as const;
    const pending = spendAmmunitionForAcceptedAttackPendingContinuation({
      state,
      subject,
      ...attack,
    });

    expect(thrownWeaponPools(pending)).toEqual(weaponsLeft(2, 3));
    expect(
      thrownWeaponPools(
        spendAmmunitionForAcceptedAttack({ state: pending, ...attack }),
      ),
    ).toEqual(weaponsLeft(2, 3));
  });

  test("throwing the last weapon ends the attack in melee too", () => {
    const state = startBattleRight(monsterBattle("guard"));
    expect(thrownWeaponPools(state)).toEqual(weaponsLeft(1, 1));
    expect(offeredTypes(state, "Spear")).toEqual(BOTH_TYPES);

    const stabbed = missedAttack(state, "Spear", "melee");
    expect(offeredTypes(withActionRestored(state, stabbed), "Spear")).toEqual(
      BOTH_TYPES,
    );

    const thrown = missedAttack(state, "Spear", "ranged");
    expect(thrownWeaponPools(thrown)).toEqual(weaponsLeft(0, 1));
    expect(offeredTypes(withActionRestored(state, thrown), "Spear")).toEqual(
      [],
    );
  });

  test("the last weapon thrown still deals its damage on a hit", () => {
    const state = startBattleRight(monsterBattle("guard"));
    const subject = attackSubject(state, "Spear", "ranged");
    const { target, result } = attackAt(state, subject, movementFeet(20));
    const roll = attackRollFill(requireHole(result, "attackRoll"), {
      total: 25,
      naturalD20: 15,
    });
    const hit = resolveBattleSubject({ state, subject, fills: [target, roll] });
    if (hit.tag !== "needsHoles") throw new Error("Expected the damage roll.");
    expect(thrownWeaponPools(hit.state)).toEqual(weaponsLeft(0, 1));

    const damaged = requireResolved(
      resolveBattleSubject({
        state: hit.state,
        subject,
        fills: [
          target,
          roll,
          damageRollFillWithGroups(requireHole(hit, "rolledDice"), [[3]]),
        ],
      }),
    ).state;
    expect(thrownWeaponPools(damaged)).toEqual(weaponsLeft(0, 1));
    // 1d6 + 1, with a 3 on the die.
    expect(fighterHp(damaged)).toBe(fighterHp(state) - 4);
  });

  test("a readied throw of the last weapon still deals its damage on a hit", () => {
    const start = startBattleRight(monsterBattle("guard", 5));
    const { selection } = attackNamed(start, "Spear", "ranged");
    const state: BattleState = {
      ...start,
      readiedResponses: new Map(start.readiedResponses).set(goblinId, {
        trigger: readyTriggerDescriptionForTest("the fighter moves"),
        response: { kind: "attack", selection },
        expiresAt: { kind: "startOfTurn", combatantId: goblinId },
      }),
    };
    const triggered = resolveBattleSubject({
      state,
      subject: {
        tag: "runtimeCommand",
        actorId: fighterId,
        command: "reportReadyTrigger",
        readiedActorId: goblinId,
      },
      fills: [],
    });
    if (triggered.tag !== "needsHoles") {
      throw new Error("Expected the readied attack's trigger.");
    }
    const pending = battleFrontierInterruptDecisionForState(triggered.state);
    if (pending === null) throw new Error("Expected the release decision.");
    const subject = {
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "releaseReadiedAttack",
      reactorId: goblinId,
      targetId: fighterId,
      procedureRef: selection.procedureRef,
    } as const;
    const released = (fills: readonly BattleFill[]) =>
      resolveBattleInterrupt({
        state: triggered.state,
        fill: interruptDecisionFill(pending.decisionHole, {
          kind: "resolve",
          responderId: goblinId,
          choice: {
            kind: "releaseReadiedAttack",
            targetId: fighterId,
            procedureRef: selection.procedureRef,
            fills,
          },
        }),
      });
    const target = attackTargetFill(
      requireHole(released([]), "targetChoice"),
      goblinId,
      fighterId,
      undefined,
      [],
      movementFeet(20),
    );
    const rolling = released([target]);
    if (rolling.tag !== "needsHoles") throw new Error("Expected the roll.");
    const roll = attackRollFill(requireHole(rolling, "attackRoll"), {
      total: 25,
      naturalD20: 15,
    });
    const hit = resolveBattleSubject({
      state: rolling.state,
      subject,
      fills: [target, roll],
    });
    if (hit.tag !== "needsHoles") throw new Error("Expected the damage roll.");
    expect(thrownWeaponPools(hit.state)).toEqual(weaponsLeft(0, 1));

    const damaged = requireResolved(
      resolveBattleSubject({
        state: hit.state,
        subject,
        fills: [
          target,
          roll,
          damageRollFillWithGroups(requireHole(hit, "rolledDice"), [[3]]),
        ],
      }),
    ).state;
    expect(thrownWeaponPools(damaged)).toEqual(weaponsLeft(0, 1));
    // 1d6 + 1, with a 3 on the die.
    expect(fighterHp(damaged)).toBe(fighterHp(state) - 4);
  });

  test.each([
    ["salamander", "Flame Spear"],
    ["solar", "Flying Sword"],
    ["mage", "Arcane Burst"],
  ])(
    "the %s's %s returns or isn't thrown, so it never runs out",
    (slug, attackName) => {
      const state = startBattleRight(monsterBattle(slug));
      expect(thrownWeaponPools(state)).toEqual([]);

      const thrown = missedAttack(state, attackName, "ranged");
      expect(
        offeredTypes(withActionRestored(state, thrown), attackName),
      ).toEqual(BOTH_TYPES);
    },
  );

  test("a Guard Captain out of Javelins still has its Multiattack, with the Longsword", () => {
    const start = startBattleRight(monsterBattle("guard_captain"));
    const lastJavelin = withThrownWeaponsLeft(start, 1);
    const multiattack = multiattackSubject(lastJavelin);
    const activated = requireResolved(
      resolveBattleSubject({
        state: lastJavelin,
        subject: multiattack,
        fills: [],
      }),
    ).state;
    expect(offeredTypes(activated, "Javelin")).toEqual(BOTH_TYPES);

    const thrown = missedAttack(activated, "Javelin", "ranged");
    expect(offeredTypes(thrown, "Javelin")).toEqual([]);
    expect(offeredTypes(thrown, "Longsword")).toEqual([["melee", undefined]]);
    const finished = missedAttack(thrown, "Longsword", "melee");
    expect(offeredTypes(finished, "Longsword")).toEqual([]);

    expect(multiattackSubject(withThrownWeaponsLeft(start, 0))).toEqual(
      multiattack,
    );
  });

  test("an Opportunity Attack is the melee type", () => {
    const state = startBattleRight(monsterBattle("ogre", 5));
    const move = {
      tag: "runtimeCommand",
      actorId: fighterId,
      command: "move",
    } as const satisfies BattleSubject;
    const moveHole = requireHole(
      resolveBattleSubject({ state, subject: move, fills: [] }),
      "movement",
    );
    const provokedBy = (attackType: AttackType) =>
      resolveBattleSubject({
        state,
        subject: move,
        fills: [
          movementFill(moveHole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [
              {
                reactorId: goblinId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  attackSubject(state, "Javelin", attackType),
                ),
              },
            ],
          }),
        ],
      });

    expect(provokedBy("ranged")).toMatchObject({
      tag: "invalid",
      message:
        "Movement Opportunity Attack threat must name a melee attack option.",
    });
    expect(provokedBy("melee").tag).toBe("needsHoles");
  });

  test("Ready offers each type as its own response", () => {
    const state = startBattleRight(monsterBattle("ogre"));
    const melee = attackSubject(state, "Javelin", "melee");
    const hole = requireHole(
      resolveBattleSubject({
        state,
        subject: { tag: "action", actorId: goblinId, action: "ready" },
        fills: [],
      }),
      "readyDeclaration",
    );

    expect(
      new Set(
        hole.responseChoices.flatMap((response) =>
          response.kind === "attack" &&
          response.selection.procedureRef === melee.procedureRef &&
          "statBlockAttackType" in response.selection
            ? [response.selection.statBlockAttackType]
            : [],
        ),
      ),
    ).toEqual(new Set(["melee", "ranged"]));
  });

  test("a selection must name the type of a Melee or Ranged attack, and of no other", () => {
    const state = startBattleRight(monsterBattle("ogre"));
    const { statBlockAttackType: _type, ...untypedJavelin } = attackNamed(
      state,
      "Javelin",
      "melee",
    ).selection;
    const typedClub = {
      ...attackNamed(state, "Greatclub", "melee").selection,
      statBlockAttackType: "melee" as const,
    };

    for (const selection of [untypedJavelin, typedClub]) {
      const subject: StatBlockAttackSubject = {
        tag: "action",
        actorId: goblinId,
        action: "attack",
        ...selection,
      };
      expect(resolveBattleSubject({ state, subject, fills: [] }).tag).toBe(
        "invalid",
      );
    }
  });

  test("a snapshot keeps the weapons left, and refuses a pool its attack doesn't name", () => {
    const state = startBattleRight(monsterBattle("ogre"));
    const snapshot = snapshotBattle(missedAttack(state, "Javelin", "ranged"));
    const decode = Schema.decodeUnknownResult(BattleSnapshotSchema);
    const encoded = Schema.encodeSync(BattleSnapshotSchema)(snapshot);
    const decoded = Result.getOrThrow(decode(encoded));
    expect(decoded).toEqual(snapshot);

    // The weapons must be a thrown-weapon pool, named apart from the pools
    // every use of the attack spends.
    const changedGraph = (change: (record: object) => object): unknown =>
      JSON.parse(JSON.stringify(encoded), (_key, value: unknown) =>
        typeof value === "object" && value !== null && !Array.isArray(value)
          ? change(value)
          : value,
      );
    const namedByNoAttack = changedGraph((record) => {
      if (!("thrownWeaponPoolRef" in record)) return record;
      const { thrownWeaponPoolRef: _ref, ...rest } = record;
      return rest;
    });
    const dailyPool = changedGraph((record) =>
      "kind" in record && record.kind === "thrownWeapon"
        ? { ...record, kind: "daily", ownership: "each" }
        : record,
    );
    for (const changed of [namedByNoAttack, dailyPool]) {
      expect(changed).not.toEqual(encoded);
      expect(Result.isFailure(decode(changed))).toBe(true);
    }
  });

  test("a snapshot keeps a legendary attack with daily uses and a thrown weapon", () => {
    const ogre = statBlockNamed("ogre");
    const javelin = ogre.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" && entry.procedure.name === "Javelin",
    );
    if (
      javelin?.kind !== "executable" ||
      javelin.procedure.kind !== "attack_roll"
    ) {
      throw new Error("Expected the Ogre's Javelin.");
    }
    const daily = Schema.decodeSync(StatBlockProcedureResourceOrdinalSchema)(1);
    // No SRD legendary action throws a weapon from the Gear.
    const legendaryThrower: typeof ogre = {
      ...ogre,
      statBlock: {
        ...ogre.statBlock,
        resources: [
          {
            ordinal: daily,
            ownership: "each",
            limit: { kind: "daily", uses: PositiveInteger(1) },
          },
        ],
        legendaryActions: {
          uses: { kind: "fixed", uses: PositiveInteger(1) },
          entries: [
            {
              kind: "executable",
              procedureOrdinal: javelin.procedureOrdinal,
              procedure: javelin.procedure,
              resourceRefs: {
                kind: "some",
                ordinals: [daily],
              },
            },
          ],
        },
      },
    };
    const snapshot = snapshotBattle(
      startBattleRight(monsterBattle("ogre", 20, legendaryThrower)),
    );
    const encoded = Schema.encodeSync(BattleSnapshotSchema)(snapshot);
    expect(
      Result.getOrThrow(
        Schema.decodeUnknownResult(BattleSnapshotSchema)(encoded),
      ),
    ).toEqual(snapshot);
  });
});
