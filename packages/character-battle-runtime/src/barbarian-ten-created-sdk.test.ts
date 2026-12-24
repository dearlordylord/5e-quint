import {
  combatantId,
  discoverBattleActs,
  resolveBattleInterrupt,
  resolveBattleSubject,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attackDamageUsesDecided,
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  ordinaryAttackDamageFills,
  requireHole,
  requireResolved,
  simultaneousEffectOrderFillInListedOrder,
  srdStatBlock,
  unitFeatureDecisionFill,
} from "./sdk-integration.test-support.ts";

const barbarianId = combatantId("combatant:created-barbarian");
const firstFoeId = combatantId("combatant:first-foe");
const secondFoeId = combatantId("combatant:second-foe");
// Strength 15, +2 from Soldier, +2 from the level-4 Ability Score Improvement.
const STR_MODIFIER = 4;
// classes.md:138-139: the Rage Damage column reads +3 at levels 9 and 10.
const RAGE_DAMAGE = 3;

function createdBarbarianSession(input: {
  readonly level: 8 | 9 | 10;
  readonly foe: "stat_block_ogre" | "stat_block_skeleton";
  readonly barbarianInitiative: number;
  readonly foesAreProne?: boolean;
}) {
  return battleSessionFromSheets({
    battleIdText: `battle:created-barbarian-${input.level}`,
    characters: [
      characterSheet({
        characterIdText: "character:created-barbarian",
        combatantId: barbarianId,
        build: createClassLevelPathBuild(
          barbarianLevelPathScenario,
          unitLibrary,
          input.level,
        ),
        initiative: input.barbarianInitiative,
        unitLibrary,
      }),
    ],
    monsters: [firstFoeId, secondFoeId].map((foeId, index) => ({
      ...monsterBattleInput(
        foeId,
        15 - index,
        srdStatBlock(statBlockId(input.foe)),
      ),
      conditions: input.foesAreProne === true ? ["prone"] : [],
    })),
  });
}

type Session = ReturnType<typeof createdBarbarianSession>;

const at = (session: Session, state: BattleState): Session =>
  battleRuntimeSessionForTest({ context: session.context, state });

function procedureRef(session: Session, featureUnitId: string) {
  return session.context.characters
    .get(barbarianId)
    ?.unitProcedureOwnership.find(
      (entry) => entry.unitId === unitId(featureUnitId),
    )?.procedureRef;
}

function requireProcedureRef(session: Session, featureUnitId: string) {
  const ref = procedureRef(session, featureUnitId);
  if (ref === undefined) throw new Error(`Expected ${featureUnitId}.`);
  return ref;
}

function resolve(
  session: Session,
  subject: BattleSubject,
  fills: readonly BattleFill[],
) {
  return resolveBattleSubject({ state: session.state, subject, fills });
}

function rage(session: Session): Session {
  const ref = requireProcedureRef(session, "barbarian_rage");
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === ref,
  );
  if (act === undefined) throw new Error("Expected the Rage act.");
  const offered = resolve(session, act.subject, []);
  if (offered.tag === "resolved") return at(session, offered.state);
  // Instinctive Pounce offers movement with Rage; stay put.
  const decline = unitFeatureDecisionFill(
    requireHole(offered, "unitFeatureDecision"),
    "decline",
  );
  return at(
    session,
    requireResolved(resolve(session, act.subject, [decline])).state,
  );
}

function longswordAttack(session: Session) {
  const subject = attackSubject(session, barbarianId, "Longsword");
  const targetHole = requireHole(resolve(session, subject, []), "targetChoice");
  const target = attackTargetFill(
    targetHole,
    barbarianId,
    firstFoeId,
    "Longsword",
  );
  return { subject, target, next: resolve(session, subject, [target]) };
}

const RECKLESS_ATTACK_REQUIRED =
  "Brutal Strike requires using or already benefiting from Reckless Attack on the chosen attack roll.";

type AttackRollHole = Extract<BattleHole, { readonly kind: "attackRoll" }>;

/** A d20 roll that uses Reckless Attack; `rollMode` is how the table rolled. */
function recklessRoll(
  session: Session,
  hole: AttackRollHole,
  input: { readonly total: number; readonly rollMode: "advantage" | "normal" },
): BattleFill {
  const fill = attackRollFill(hole, { ...input, naturalD20: 10 });
  return {
    ...fill,
    value: {
      ...fill.value,
      activatedOngoingFeatureProcedureRef: requireProcedureRef(
        session,
        "barbarian_reckless_attack",
      ),
    },
  };
}

/** Misses with the first Longsword attack, with or without Reckless Attack. */
function missFirstAttack(
  session: Session,
  input: { readonly reckless: boolean; readonly rollMode?: "advantage" },
): Session {
  const attack = longswordAttack(session);
  const prefix: BattleFill[] = [attack.target];
  let next = attack.next;
  if (next.tag === "needsHoles" && next.frontier.kind === "holes") {
    const offer = next.frontier.holes.find(
      (hole) => hole.kind === "unitFeatureDecision",
    );
    if (offer !== undefined) {
      prefix.push(unitFeatureDecisionFill(offer, "decline"));
      next = resolve(session, attack.subject, prefix);
    }
  }
  const hole = requireHole(next, "attackRoll");
  const roll = input.reckless
    ? recklessRoll(session, hole, { total: 1, rollMode: "advantage" })
    : attackRollFill(hole, {
        total: 1,
        naturalD20: 10,
        rollMode: input.rollMode ?? "normal",
      });
  return at(
    session,
    requireResolved(resolve(session, attack.subject, [...prefix, roll])).state,
  );
}

function foe(state: BattleState, id: CombatantId) {
  const combatant = snapshotBattle(state).combatants.find(
    (candidate) => candidate.combatantId === id,
  );
  if (combatant === undefined) throw new Error("Expected the foe.");
  return combatant;
}

describe("Brutal Strike on a Barbarian 9 created directly", () => {
  const opening = () =>
    createdBarbarianSession({
      level: 9,
      foe: "stat_block_ogre",
      barbarianInitiative: 20,
    });

  /** Hits with Reckless Attack and Brutal Strike, up to the choice of its effect. */
  function brutalStrikeHit(
    session: Session,
    attack: ReturnType<typeof longswordAttack>,
  ) {
    const offer = requireHole(attack.next, "unitFeatureDecision");
    expect(offer).toMatchObject({ label: "Use Brutal Strike" });
    const use = unitFeatureDecisionFill(offer, "use");
    const rollHole = requireHole(
      resolve(session, attack.subject, [attack.target, use]),
      "attackRoll",
    );
    expect(
      resolve(session, attack.subject, [
        attack.target,
        use,
        recklessRoll(session, rollHole, { total: 20, rollMode: "advantage" }),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Brutal Strike requires Advantage to forgo and an attack roll matching the remaining circumstances.",
    });
    const fills: BattleFill[] = [
      attack.target,
      use,
      recklessRoll(session, rollHole, { total: 20, rollMode: "normal" }),
    ];
    const chosen = resolve(session, attack.subject, fills);
    // Frenzy or Savage Attacker comes at the same time as Brutal Strike.
    if (
      chosen.tag === "needsHoles" &&
      chosen.frontier.kind === "holes" &&
      chosen.frontier.holes.some(
        ({ kind }) => kind === "simultaneousEffectOrder",
      )
    ) {
      fills.push(
        simultaneousEffectOrderFillInListedOrder(
          requireHole(chosen, "simultaneousEffectOrder"),
        ),
      );
    }
    const effect = requireHole(
      resolve(session, attack.subject, fills),
      "triggeredUseDecision",
    );
    return { effect, fills };
  }

  test("a Raging Reckless Strength attack forgoes Advantage for an extra d10 and Hamstring Blow", () => {
    const session = rage(opening());
    const attack = longswordAttack(session);
    const { effect, fills } = brutalStrikeHit(session, attack);
    expect(effect.choices).toEqual([
      "forceful_blow",
      "hamstring_blow",
      "decline",
    ]);
    fills.push({
      kind: "triggeredUseDecision",
      holeId: effect.holeId,
      value: "hamstring_blow",
    });
    // The Soldier's Savage Attacker is offered next; decline it.
    const hit = attackDamageUsesDecided({
      state: session.state,
      subject: attack.subject,
      prefixFills: fills,
      take: () => false,
    });
    const { damage } = hit;
    const riders =
      "attackDamageRiders" in damage ? (damage.attackDamageRiders ?? []) : [];
    expect(riders).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          procedureRef: requireProcedureRef(session, "barbarian_brutal_strike"),
          damage: { dice: 1, dieSize: 10, damageType: "slashing" },
        }),
      ]),
    );
    // The Longsword d8 rolls 1, the Brutal Strike d10 7 and the Frenzy 3d6 3.
    const resolved = requireResolved(
      resolve(
        session,
        attack.subject,
        ordinaryAttackDamageFills({
          state: session.state,
          subject: attack.subject,
          prefixFills: hit.fills,
          damage,
          damageDice: [
            [1],
            ...riders.map((rider) =>
              rider.damage.dieSize === 10 ? [7] : [1, 1, 1],
            ),
          ],
        }),
      ),
    );
    expect(foe(resolved.state, firstFoeId).hp).toBe(
      foe(session.state, firstFoeId).hp -
        (1 + STR_MODIFIER + RAGE_DAMAGE + 7 + 3),
    );
    expect(foe(session.state, firstFoeId).movement.speedFeet).toBe(40);
    expect(foe(resolved.state, firstFoeId).movement.speedFeet).toBe(25);
  });

  // classes.md:311 (Forceful Blow): "The target is pushed 15 feet straight away
  // from you. You can then move up to half your Speed straight toward the target
  // without provoking Opportunity Attacks."
  test("Forceful Blow pushes 15 feet and allows a move of half the Speed that provokes nothing", () => {
    const session = opening();
    const attack = longswordAttack(session);
    const { effect, fills } = brutalStrikeHit(session, attack);
    fills.push({
      kind: "triggeredUseDecision",
      holeId: effect.holeId,
      value: "forceful_blow",
    });
    fills.push(
      unitFeatureDecisionFill(
        requireHole(
          resolve(session, attack.subject, fills),
          "unitFeatureDecision",
        ),
        "use",
      ),
    );
    const move = requireHole(
      resolve(session, attack.subject, fills),
      "movement",
    );
    // The Barbarian's Speed is 40 feet: 30, and 10 from Fast Movement.
    expect(move.movementBudgetFeet).toBe(20);
    const follows = (
      feet: number,
      provokedOpportunityAttacks: readonly unknown[] = [],
    ) =>
      ({
        kind: "movement",
        holeId: move.holeId,
        value: {
          speedKind: "walk",
          path: [
            {
              distanceFeet: movementFeet(feet),
              activity: "ordinary",
              difficultTerrain: "none",
              movesCloserThroughDirectionalArea: false,
              draggedGrappledTargetIds: [],
            },
          ],
          provokedOpportunityAttacks,
          additionalSpeedSegments: [],
          brutalStrikeForcefulBlow: move.brutalStrikeForcefulBlow,
        },
      }) as BattleFill;
    expect(
      resolve(session, attack.subject, [...fills, follows(25)]),
    ).toMatchObject({ tag: "invalid" });
    expect(
      resolve(session, attack.subject, [
        ...fills,
        follows(20, [{ reactorId: secondFoeId }]),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Brutal Strike Forceful Blow movement does not provoke Opportunity Attacks.",
    });
    const hit = attackDamageUsesDecided({
      state: session.state,
      subject: attack.subject,
      prefixFills: [...fills, follows(20)],
      take: () => false,
    });
    const resolved = requireResolved(
      resolve(
        session,
        attack.subject,
        ordinaryAttackDamageFills({
          state: session.state,
          subject: attack.subject,
          prefixFills: hit.fills,
          damage: hit.damage,
          damageDice: [[1], [7]],
        }),
      ),
    );
    expect(resolved.shovePushes).toMatchObject([
      {
        targetId: firstFoeId,
        disposition: {
          kind: "pushed",
          distanceFeet: 15,
          provokesOpportunityAttacks: false,
        },
      },
    ]);
    // The move is Forceful Blow's own: the turn's movement is whole.
    expect(foe(resolved.state, barbarianId).movement.remainingFeet).toBe(40);
  });

  test("Brutal Strike cannot be used on a roll that does not use Reckless Attack", () => {
    const session = opening();
    const attack = longswordAttack(session);
    const use = unitFeatureDecisionFill(
      requireHole(attack.next, "unitFeatureDecision"),
      "use",
    );
    const rollHole = requireHole(
      resolve(session, attack.subject, [attack.target, use]),
      "attackRoll",
    );
    expect(
      resolve(session, attack.subject, [
        attack.target,
        use,
        attackRollFill(rollHole, { total: 20, naturalD20: 10 }),
      ]),
    ).toMatchObject({ tag: "invalid", message: RECKLESS_ATTACK_REQUIRED });
  });

  // classes.md:308: "If you use Reckless Attack, you can forgo any Advantage on
  // one Strength-based attack roll of your choice". Advantage from the target
  // alone is not enough.
  test("Advantage from a Prone target does not make up for Reckless Attack", () => {
    const session = createdBarbarianSession({
      level: 9,
      foe: "stat_block_ogre",
      barbarianInitiative: 20,
      foesAreProne: true,
    });
    const attack = longswordAttack(session);
    const use = unitFeatureDecisionFill(
      requireHole(attack.next, "unitFeatureDecision"),
      "use",
    );
    const rollHole = requireHole(
      resolve(session, attack.subject, [attack.target, use]),
      "attackRoll",
    );
    expect(
      resolve(session, attack.subject, [
        attack.target,
        use,
        attackRollFill(rollHole, { total: 20, naturalD20: 10 }),
      ]),
    ).toMatchObject({ tag: "invalid", message: RECKLESS_ATTACK_REQUIRED });

    const second = longswordAttack(
      missFirstAttack(session, { reckless: false, rollMode: "advantage" }),
    );
    expect(requireHole(second.next, "attackRoll")).toMatchObject({
      rollMode: "advantage",
    });
  });

  test("the second attack offers Brutal Strike only if the first used Reckless Attack", () => {
    const reckless = longswordAttack(
      missFirstAttack(opening(), { reckless: true }),
    );
    expect(requireHole(reckless.next, "unitFeatureDecision")).toMatchObject({
      label: "Use Brutal Strike",
    });
    const cautious = longswordAttack(
      missFirstAttack(opening(), { reckless: false }),
    );
    expect(requireHole(cautious.next, "attackRoll")).toBeDefined();
  });

  test("a created Barbarian 8 using Reckless Attack is not offered Brutal Strike", () => {
    const eight = createdBarbarianSession({
      level: 8,
      foe: "stat_block_ogre",
      barbarianInitiative: 20,
    });
    expect(procedureRef(eight, "barbarian_brutal_strike")).toBeUndefined();
    const second = longswordAttack(missFirstAttack(eight, { reckless: true }));
    expect(requireHole(second.next, "attackRoll")).toBeDefined();
  });
});

/** A foe on its own turn damages the Barbarian from `distanceFeet` away. */
function foeDamagesBarbarian(
  session: Session,
  input: {
    readonly foeId: CombatantId;
    readonly attackName: "Shortsword" | "Shortbow";
    readonly distanceFeet: number;
  },
) {
  const subject = attackSubject(session, input.foeId, input.attackName);
  const targetHole = requireHole(resolve(session, subject, []), "targetChoice");
  const distanceFeet = movementFeet(input.distanceFeet);
  const target = attackTargetFill(
    targetHole,
    input.foeId,
    barbarianId,
    input.attackName,
    input.attackName === "Shortbow"
      ? [
          {
            kind: "rangedAttackEnemyProximity" as const,
            attackerId: input.foeId,
            procedureRef: subject.procedureRef,
            enemies: [],
          },
        ]
      : [],
    distanceFeet,
  );
  const rollHole = requireHole(
    resolve(session, subject, [target]),
    "attackRoll",
  );
  const roll = attackRollFill(rollHole, { total: 25, naturalD20: 15 });
  const damageHole = requireHole(
    resolve(session, subject, [target, roll]),
    "rolledDice",
  );
  return resolve(session, subject, [
    target,
    roll,
    damageRollFillWithGroups(damageHole, [[4]]),
  ]);
}

function endTurn(session: Session): Session {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected to end the turn.");
  return at(session, requireResolved(resolve(session, act.subject, [])).state);
}

describe("Retaliation on a Berserker 10 created directly", () => {
  const opening = (level: 9 | 10) =>
    createdBarbarianSession({
      level,
      foe: "stat_block_skeleton",
      barbarianInitiative: 1,
    });

  test("offers one melee attack against a creature 5 feet away, and none once the Reaction is spent", () => {
    const session = opening(10);
    const damaged = foeDamagesBarbarian(session, {
      foeId: firstFoeId,
      attackName: "Shortsword",
      distanceFeet: 5,
    });
    const decision = requireHole(damaged, "interruptDecision");
    if (damaged.tag !== "needsHoles") throw new Error("Expected an interrupt.");
    const choice =
      damaged.frontier.kind === "interruptDecision"
        ? damaged.frontier.choices.find(
            (candidate) => candidate.kind === "nestedProcedure",
          )
        : undefined;
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "retaliationAttack"
    ) {
      throw new Error("Expected a Retaliation attack choice.");
    }
    const { procedureRef, attackAbility, attackDamageType } = choice.subject;
    if (attackAbility === undefined || attackDamageType === undefined) {
      throw new Error("Expected a character attack selection.");
    }
    const started = resolveBattleInterrupt({
      state: damaged.state,
      fill: {
        kind: "interruptDecision",
        holeId: decision.holeId,
        value: {
          kind: "resolve",
          responderId: barbarianId,
          choice: {
            kind: "retaliationAttack",
            selection: { procedureRef, attackAbility, attackDamageType },
            fills: [],
          },
        },
      },
    });
    if (started.tag !== "needsHoles" || started.frontier.kind !== "holes") {
      throw new Error("Expected the Retaliation attack to start.");
    }
    const subject = started.frontier.replaySubject;
    const retaliating = at(session, started.state);
    const target = attackTargetFill(
      requireHole(started, "targetChoice"),
      barbarianId,
      firstFoeId,
      "Longsword",
    );
    const rollHole = requireHole(
      resolve(retaliating, subject, [target]),
      "attackRoll",
    );
    const roll = attackRollFill(rollHole, { total: 20, naturalD20: 10 });
    const hit = attackDamageUsesDecided({
      state: retaliating.state,
      subject,
      prefixFills: [target, roll],
      take: () => false,
    });
    const retaliated = requireResolved(
      resolve(
        retaliating,
        subject,
        ordinaryAttackDamageFills({
          state: retaliating.state,
          subject,
          prefixFills: hit.fills,
          damage: hit.damage,
          damageDice: [[1]],
        }),
      ),
    );
    expect(foe(retaliated.state, firstFoeId).hp).toBe(
      foe(session.state, firstFoeId).hp - (1 + STR_MODIFIER),
    );

    const nextFoeTurn = endTurn(at(session, retaliated.state));
    expect(
      foeDamagesBarbarian(nextFoeTurn, {
        foeId: secondFoeId,
        attackName: "Shortsword",
        distanceFeet: 5,
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  test("is not offered for damage from 10 feet away", () => {
    const damaged = foeDamagesBarbarian(opening(10), {
      foeId: firstFoeId,
      attackName: "Shortbow",
      distanceFeet: 10,
    });
    expect(damaged).toMatchObject({ tag: "resolved" });
  });

  test("is not offered to a created Barbarian 9", () => {
    const session = opening(9);
    expect(procedureRef(session, "barbarian_retaliation")).toBeUndefined();
    const damaged = foeDamagesBarbarian(session, {
      foeId: firstFoeId,
      attackName: "Shortsword",
      distanceFeet: 5,
    });
    expect(damaged).toMatchObject({ tag: "resolved" });
  });
});

test("a created Barbarian 10 deals +3 Rage Damage with a Strength-based hit", () => {
  const session = rage(
    createdBarbarianSession({
      level: 10,
      foe: "stat_block_ogre",
      barbarianInitiative: 20,
    }),
  );
  const attack = longswordAttack(session);
  const decline = unitFeatureDecisionFill(
    requireHole(attack.next, "unitFeatureDecision"),
    "decline",
  );
  const rollHole = requireHole(
    resolve(session, attack.subject, [attack.target, decline]),
    "attackRoll",
  );
  const hit = attackDamageUsesDecided({
    state: session.state,
    subject: attack.subject,
    prefixFills: [
      attack.target,
      decline,
      attackRollFill(rollHole, { total: 20, naturalD20: 10 }),
    ],
    take: () => false,
  });
  const resolved = requireResolved(
    resolve(
      session,
      attack.subject,
      ordinaryAttackDamageFills({
        state: session.state,
        subject: attack.subject,
        prefixFills: hit.fills,
        damage: hit.damage,
        damageDice: [[1]],
      }),
    ),
  );
  expect(foe(resolved.state, firstFoeId).hp).toBe(
    foe(session.state, firstFoeId).hp - (1 + STR_MODIFIER + RAGE_DAMAGE),
  );
});
