// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY species_goliath_giant_ancestry
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY-AFTER-HIT species_goliath_giant_ancestry
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY-DAMAGE-TAKEN species_goliath_giant_ancestry
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY-RETALIATORY-DAMAGE species_goliath_giant_ancestry
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.species-ancestry-benefit-choice
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-after-hit
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-damage-taken
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-retaliatory-damage
import {
  BattleHoleIdSchema,
  battleFrontierInterruptDecisionForState,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleInterruptProcedureChoice,
  type BattlePendingTransaction,
  type BattleRuntimeSession,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  GIANT_ANCESTRY_CHOICE_KEY,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import {
  characterSheetResources,
  completeLongRest,
  finishLongRest,
  startLongRest,
} from "@dnd/character-sheet-runtime";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { damageAmount, DieRollResult } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { describe, expect, test } from "vitest";

import { openAfterDamageSequenceInterruptWindow } from "../../battle-runtime/src/battle-reducer/interrupt-execution.ts";
import { withEnclosingBarrier } from "../../battle-runtime/src/resilient-sphere.test-support.ts";
import { battleTable } from "../../battle-runtime/src/battle-table.test-support.ts";
import { withMistCloudForm } from "../../battle-runtime/src/gaseous-form.test-support.ts";
import { withSyntheticConcentration } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";

import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCombatant,
  simultaneousEffectOrderFillInListedOrder,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const goliathId = combatantId("combatant:goliath");
const opponentId = combatantId("opponent");
const GIANT_ANCESTRY = unitId("species_goliath_giant_ancestry");

/** A real-catalog Goliath Fighter of `level` with the benefit, Cloud's Jaunt by default. */
function goliath(
  level: number,
  benefit = "clouds_jaunt",
  id = goliathId,
  className = "class_fighter",
) {
  const fighter = classUnitId(unitId(className));
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:goliath-giant-ancestry-${benefit}-${className}-${level}`,
      unitLibrary,
      speciesUnitId: unitId("species_goliath"),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(GIANT_ANCESTRY, GIANT_ANCESTRY_CHOICE_KEY)]: [
          creationChoiceOptionId(benefit),
        ],
      },
      progression: {
        startingClass: fighter,
        advancements: Array.from({ length: level - 1 }, () => ({
          classUnitId: fighter,
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        })),
      },
      // The package's Javelins are in hand, not its Flail.
      selectLoadout: (source) =>
        source.slot !== "weapon" || source.equipmentUnitId === "weapon_javelin",
    }),
    unitLibrary,
  });
  if (result.tag !== "ready")
    throw new Error(`Goliath creation: ${result.tag}`);
  return characterSheet({
    characterIdText: `character:goliath-giant-ancestry-${benefit}-${String(id)}`,
    combatantId: id,
    build: result.build,
    initiative: 20,
  });
}

function giantAncestryUses(sheet: ReturnType<typeof goliath>["sheet"]) {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === GIANT_ANCESTRY,
  );
}

describe("Giant Ancestry (SRD 5.2.1 character-origins.md:261)", () => {
  test("the build keeps the chosen benefit", () => {
    expect(goliath(1).sheet.build.speciesChoiceFacts).toEqual({
      giantAncestry: { kind: "giantAncestry", benefitId: "clouds_jaunt" },
    });
  });

  // No battle runs Cloud's Jaunt yet, so a battle offers no act
  // that spends a use, and the sheet counts none.
  test("neither the sheet nor a battle has uses of a benefit that nothing runs", () => {
    const hero = goliath(5);
    expect(giantAncestryUses(hero.sheet)).toBeUndefined();
    const session = battleSessionFromSheets({
      battleIdText: "battle:goliath-giant-ancestry",
      characters: [hero],
      monsters: [
        monsterBattleInput(
          opponentId,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    });
    const ownership = session.context.characters.get(goliathId);
    expect(
      ownership?.unitProcedureOwnership.some(
        (entry) => entry.unitId === GIANT_ANCESTRY,
      ),
    ).toBe(false);
    expect(discoverBattleActs(session).length).toBeGreaterThan(0);

    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: hero.sheet,
        battleSession: session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toBeUndefined();
  });
});

const secondGoliathId = combatantId("combatant:second-goliath");

/** Goliaths of level 5 (Proficiency Bonus 3) against one creature. */
function afterHitBattle(
  benefits: readonly string[],
  opponent: Parameters<typeof statBlockId>[0] = "stat_block_ogre",
) {
  const heroes = benefits.map((benefit, index) =>
    goliath(5, benefit, index === 0 ? goliathId : secondGoliathId),
  );
  return {
    heroes,
    session: battleSessionFromSheets({
      battleIdText: "battle:goliath-after-hit",
      characters: heroes,
      monsters: [
        monsterBattleInput(opponentId, 10, srdStatBlock(statBlockId(opponent))),
      ],
    }),
  };
}

const javelinOf = (session: BattleRuntimeSession, actorId: CombatantId) =>
  discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === actorId &&
      !("weaponDelivery" in act.subject) &&
      !("weaponChange" in act.subject) &&
      act.presentation.kind === "attack" &&
      act.presentation.name === "Javelin",
  )?.subject;

/** Ends turns until the Goliath can take the Attack action. */
function turnOf(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): BattleRuntimeSession {
  if (javelinOf(session, actorId) !== undefined) return session;
  const ends = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (ends === undefined) throw new Error("No turn can end.");
  const ended = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: ends.subject, fills: [] },
  });
  if (ended.tag !== "settled") throw new Error(`End Turn: ${ended.tag}.`);
  return turnOf(ended.session, actorId);
}

type Decision = Extract<BattleHole, { readonly kind: "triggeredUseDecision" }>;

/** The answer to one question of the attack, every die a 2. */
function answer(
  hole: BattleHole,
  takes: (label: string) => boolean,
  asked: Decision[],
): BattleFill {
  if (hole.kind === "triggeredUseDecision") {
    asked.push(hole);
    return {
      kind: "triggeredUseDecision",
      holeId: hole.holeId,
      value: takes(hole.label) ? "use" : "decline",
    };
  }
  if (hole.kind === "rolledDice" && "damageDice" in hole)
    return damageRollFillWithGroups(
      hole,
      hole.damageDice.groups.map(({ dice }) =>
        Array.from({ length: Number(dice) }, () => 2),
      ),
    );
  if (hole.kind === "simultaneousEffectOrder")
    return simultaneousEffectOrderFillInListedOrder(hole);
  if (hole.kind === "attackDamageDisposition")
    return {
      kind: "attackDamageDisposition",
      holeId: hole.holeId,
      value: { kind: "ordinaryDamage" },
    };
  throw new Error(`Unexpected ${hole.kind}.`);
}

/**
 * The Goliath hits the opponent with a Javelin, every die a 2. Each
 * decision `takes` names is used, the others declined. Returns the decisions
 * asked and the session after the attack.
 */
function hits(
  before: BattleRuntimeSession,
  actorId: CombatantId,
  takes: (label: string) => boolean,
  naturalD20 = 15,
): {
  readonly asked: readonly Decision[];
  readonly session: BattleRuntimeSession;
} {
  const session = turnOf(before, actorId);
  const subject = javelinOf(session, actorId);
  if (subject === undefined) throw new Error("No Javelin attack.");
  let fills: readonly BattleFill[] = [];
  let current = session;
  let transaction: BattlePendingTransaction | null = null;
  const asked: Decision[] = [];
  for (;;) {
    const result = settleBattleRuntimeTransaction({
      session: current,
      transaction,
      operation: { kind: "ordinarySubject", subject, fills },
    });
    if (result.tag === "settled") return { asked, session: result.session };
    if (
      result.tag !== "needsHoles" ||
      result.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error(`The attack stopped at ${result.tag}.`);
    current = result.resolution.session;
    transaction = result.transaction;
    const [hole] = result.resolution.envelope.frontier.holes;
    if (hole === undefined) throw new Error("No hole is open.");
    fills = [
      hole.kind === "targetChoice"
        ? attackTargetFill(hole, actorId, opponentId, "Javelin")
        : hole.kind === "attackRoll"
          ? attackRollFill(hole, {
              total: 25,
              naturalD20,
              // An attack within 5 feet of a Prone creature has Advantage.
              ...(hasCondition(
                combatantConditions(session.state, opponent(session)),
                "prone",
              )
                ? { rollMode: "advantage" as const }
                : {}),
            })
          : answer(hole, takes, asked),
    ];
  }
}

const labels = (asked: readonly Decision[]) => asked.map(({ label }) => label);
const opponent = (session: BattleRuntimeSession) =>
  requireCombatant(session.state, opponentId);

describe("Giant Ancestry after a hit (SRD 5.2.1 character-origins.md:262-268)", () => {
  // "a number of times equal to your Proficiency Bonus".
  test("the sheet and the battle count the uses of a benefit that a battle runs", () => {
    const { heroes, session } = afterHitBattle(["fires_burn"]);
    const [hero] = heroes;
    expect(giantAncestryUses(hero.sheet)).toMatchObject({
      count: 3,
      expended: 0,
    });
    expect(
      session.context.characters
        .get(goliathId)
        ?.unitProcedureOwnership.some(
          (entry) => entry.unitId === GIANT_ANCESTRY,
        ),
    ).toBe(true);
    expect(giantAncestryUses(goliath(5, "clouds_jaunt").sheet)).toBeUndefined();
  });

  test("Fire's Burn joins the damage while a use is left, and the sheet keeps the uses spent", () => {
    let { session } = afterHitBattle(["fires_burn"]);
    const [{ sheet }] = afterHitBattle(["fires_burn"]).heroes;
    const start = Number(opponent(session).hp);
    for (let use = 1; use <= 3; use += 1) {
      const struck = hits(session, goliathId, (label) =>
        label.startsWith("Fire's Burn"),
      );
      expect(labels(struck.asked)).toContain(
        "Fire's Burn: 1d10 Fire damage with this hit's damage roll",
      );
      session = struck.session;
    }
    const spent = hits(session, goliathId, (label) =>
      label.startsWith("Fire's Burn"),
    );
    expect(labels(spent.asked).join()).not.toContain("Fire's Burn");
    const plainHit =
      Number(opponent(session).hp) - Number(opponent(spent.session).hp);
    // Four hits of the same damage, three of them with 2 Fire damage.
    expect(Number(opponent(spent.session).hp)).toBe(
      start - 4 * plainHit - 3 * 2,
    );
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet,
        battleSession: spent.session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ count: 3, expended: 3 });
    // "you regain all expended uses when you finish a Long Rest".
    const longRest = requireResultSuccess(
      startLongRest({ sheet: settled, timing: { tag: "noPriorLongRest" } }),
    );
    const rested = requireResultSuccess(
      completeLongRest({
        completion: requireResultSuccess(
          finishLongRest({
            rest: longRest,
            restedTicks: longRest.requiredRestTicks,
          }),
        ),
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(rested)).toMatchObject({ count: 3, expended: 0 });
  });

  // A199: Burn's die joins the damage roll, so a Critical Hit doubles it.
  test("a Critical Hit doubles Fire's Burn's die", () => {
    const {
      session,
      heroes: [{ sheet }],
    } = afterHitBattle(["fires_burn"]);
    const start = Number(opponent(session).hp);
    const struck = hits(
      session,
      goliathId,
      (label) => label.startsWith("Fire's Burn"),
      20,
    );
    // 2d6 + 4 Piercing and 2d10 Fire damage, every die a 2.
    expect(Number(opponent(struck.session).hp)).toBe(
      start - (2 + 2 + 4) - (2 + 2),
    );
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet,
        battleSession: struck.session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ count: 3, expended: 1 });
  });

  test("Hill's Tumble is not offered once no use is left", () => {
    let { session } = afterHitBattle(["hills_tumble"]);
    const takes = (label: string) => label.startsWith("Hill's Tumble");
    for (let use = 1; use <= 3; use += 1) {
      const struck = hits(session, goliathId, takes);
      expect(labels(struck.asked).some(takes)).toBe(true);
      session = struck.session;
    }
    expect(labels(hits(session, goliathId, takes).asked).some(takes)).toBe(
      false,
    );
  });

  // "reduce its Speed by 10 feet", without the cap that Slow names: each applies.
  test("two Frost's Chills lower the target's Speed by 20 feet", () => {
    let { session } = afterHitBattle(["frosts_chill", "frosts_chill"]);
    const speedOf = (state: BattleRuntimeSession["state"]) =>
      snapshotBattle(state).combatants.find(
        ({ combatantId: id }) => id === opponentId,
      )?.movement?.speedFeet;
    const start = Number(speedOf(session.state));
    for (const actorId of [goliathId, secondGoliathId])
      session = hits(session, actorId, (label) =>
        label.startsWith("Frost's Chill"),
      ).session;
    expect(speedOf(session.state)).toBe(start - 20);
  });

  // "When you hit a Large or smaller creature".
  test.each([
    ["stat_block_ogre", true],
    // Huge.
    ["stat_block_elephant", false],
    // Large, and immune to the Prone condition.
    ["stat_block_ochre_jelly", false],
  ] as const)(
    "Hill's Tumble against %s is offered: %s",
    (statBlock, offered) => {
      const { session } = afterHitBattle(["hills_tumble"], statBlock);
      const struck = hits(session, goliathId, (label) =>
        label.startsWith("Hill's Tumble"),
      );
      expect(
        labels(struck.asked).some((label) => label.startsWith("Hill's Tumble")),
      ).toBe(offered);
      expect(
        hasCondition(
          combatantConditions(struck.session.state, opponent(struck.session)),
          "prone",
        ),
      ).toBe(offered);
    },
  );
});

type Offered = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "reactionModifier" }
>;

/** A monster that attacks the Goliath, and the face of each of its damage dice. */
type Striker = {
  readonly id: CombatantId;
  readonly attack: string;
  readonly face: number;
};
const OGRE: Striker = { id: opponentId, attack: "Greatclub", face: 2 };
const SECOND_OGRE: Striker = {
  id: combatantId("second-ogre"),
  attack: "Greatclub",
  face: 2,
};
const BABOON: Striker = { id: opponentId, attack: "Bite", face: 1 };

/** The striker's attack, once it is the striker's turn. */
function attackOf(session: BattleRuntimeSession, striker: Striker) {
  return discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "action" &&
      act.subject.action === "attack" &&
      act.subject.actorId === striker.id &&
      act.presentation.kind === "attack" &&
      act.presentation.name === striker.attack,
  )?.subject;
}

/** What the table says of the target as the striker attacks the Goliath. */
function factsOfAttack(before: BattleRuntimeSession, striker: Striker) {
  const session = strikerTurn(before, striker);
  const subject = attackOf(session, striker);
  if (subject === undefined) throw new Error(`No ${striker.attack} attack.`);
  const asked = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (asked.tag !== "needsHoles") throw new Error("The attack asks nothing.");
  const { frontier } = asked.resolution.envelope;
  const [hole] = frontier.kind === "holes" ? frontier.holes : [];
  if (hole?.kind !== "targetChoice") throw new Error("No target is asked.");
  const target = attackTargetFill(hole, striker.id, goliathId, striker.attack);
  if (target.kind !== "targetChoice" || target.spatialFacts === undefined)
    throw new Error("The target has no distance.");
  return target.spatialFacts;
}

function strikerTurn(
  session: BattleRuntimeSession,
  striker: Striker,
): BattleRuntimeSession {
  if (attackOf(session, striker) !== undefined) return session;
  const ends = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (ends === undefined) throw new Error("No turn can end.");
  const ended = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: ends.subject, fills: [] },
  });
  if (ended.tag !== "settled") throw new Error(`End Turn: ${ended.tag}.`);
  return strikerTurn(ended.session, striker);
}

/**
 * The striker, the Ogre by default, hits the Goliath. Each Reaction offered
 * goes to `react`, which answers it with the 1d12 roll or declines with null.
 * Returns the Reactions offered and the session after.
 */
function ogreHits(
  before: BattleRuntimeSession,
  react: (offered: Offered) => number | null,
  striker = OGRE,
): {
  readonly offered: readonly Offered[];
  readonly session: BattleRuntimeSession;
} {
  const session = strikerTurn(before, striker);
  const subject = attackOf(session, striker);
  if (subject === undefined) throw new Error(`No ${striker.attack} attack.`);
  let current = session;
  let transaction: BattlePendingTransaction | null = null;
  let operation: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["operation"] = { kind: "ordinarySubject", subject, fills: [] };
  const offered: Offered[] = [];
  for (;;) {
    const result = settleBattleRuntimeTransaction({
      session: current,
      transaction,
      operation,
    });
    if (result.tag === "settled") return { offered, session: result.session };
    if (result.tag !== "needsHoles")
      throw new Error(`The attack stopped at ${result.tag}.`);
    current = result.resolution.session;
    transaction = result.transaction;
    const { frontier } = result.resolution.envelope;
    if (frontier.kind === "interruptDecision") {
      const choice = battleFrontierInterruptDecisionForState(
        current.state,
      )?.choices.find(
        (candidate): candidate is Offered =>
          candidate.kind === "reactionModifier" &&
          candidate.responderId === goliathId,
      );
      if (choice === undefined) throw new Error("No Reaction for the Goliath.");
      offered.push(choice);
      const roll = react(choice);
      const rollHole = choice.initialHoles.find(
        (hole): hole is Extract<BattleHole, { readonly kind: "rolledDice" }> =>
          hole.kind === "rolledDice",
      );
      const value: BattleInterruptDecision =
        roll === null || rollHole === undefined
          ? { kind: "decline", responderId: goliathId }
          : {
              kind: "resolve",
              responderId: goliathId,
              choice: {
                kind: "reactionRollOrDamageReduction",
                procedureRef: choice.modifier.procedureRef,
                modifierKind: choice.modifier.kind,
                fills: [damageRollFillWithGroups(rollHole, [[roll]])],
              },
            };
      operation = {
        kind: "interruptDecision",
        fill: {
          kind: "interruptDecision",
          holeId: frontier.decisionHole.holeId,
          value,
        },
      };
      continue;
    }
    const [hole] = frontier.holes;
    if (hole === undefined) throw new Error("No hole is open.");
    operation = {
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills: [
        hole.kind === "targetChoice"
          ? attackTargetFill(hole, striker.id, goliathId, striker.attack)
          : hole.kind === "attackRoll"
            ? attackRollFill(hole, { total: 25, naturalD20: 15 })
            : hole.kind === "rolledDice" && "damageDice" in hole
              ? damageRollFillWithGroups(
                  hole,
                  hole.damageDice.groups.map(({ dice }) =>
                    Array.from({ length: Number(dice) }, () => striker.face),
                  ),
                )
              : answer(hole, () => false, []),
      ],
    };
  }
}

function stoneBattle(
  className = "class_fighter",
  monsters = [
    monsterBattleInput(
      opponentId,
      10,
      srdStatBlock(statBlockId("stat_block_ogre")),
    ),
  ],
) {
  const hero = goliath(5, "stones_endurance", goliathId, className);
  return {
    hero,
    session: battleSessionFromSheets({
      battleIdText: "battle:goliath-stones-endurance",
      characters: [hero],
      monsters,
    }),
  };
}

/** The Goliath Barbarian enters its Rage on its first turn. */
function rages(session: BattleRuntimeSession) {
  const procedureRef = session.context.characters
    .get(goliathId)
    ?.unitProcedureOwnership.find(
      ({ unitId }) => unitId === "barbarian_rage",
    )?.procedureRef;
  const rage = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === procedureRef,
  );
  if (rage === undefined) throw new Error("No Rage act.");
  const raged = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: rage.subject, fills: [] },
  });
  if (raged.tag !== "settled") throw new Error(`Rage: ${raged.tag}.`);
  return raged.session;
}

const goliathHp = (session: BattleRuntimeSession) =>
  Number(requireCombatant(session.state, goliathId).hp);
const conModifier = (session: BattleRuntimeSession) =>
  Number(
    requireCombatant(session.state, goliathId).armorClass.abilityModifiers.con,
  );

describe("Stone's Endurance (SRD 5.2.1 character-origins.md:271)", () => {
  test("the sheet and the battle count its uses", () => {
    const { hero, session } = stoneBattle();
    expect(giantAncestryUses(hero.sheet)).toMatchObject({
      count: 3,
      expended: 0,
    });
    expect(
      session.context.characters
        .get(goliathId)
        ?.unitProcedureOwnership.some(
          (entry) => entry.unitId === GIANT_ANCESTRY,
        ),
    ).toBe(true);
  });

  // "roll 1d12. Add your Constitution modifier to the number rolled and reduce
  // the damage by that total."
  test("the Reaction reduces the hit's damage by 1d12 plus the Constitution modifier", () => {
    const { session } = stoneBattle();
    const plain = ogreHits(session, () => null);
    const damage = goliathHp(session) - goliathHp(plain.session);
    expect(plain.offered).toHaveLength(1);
    const [choice] = plain.offered;
    expect(choice?.modifier).toMatchObject({
      kind: "damageRollReduction",
      reduction: {
        dice: 1,
        dieSize: 12,
        flatModifier: conModifier(session),
      },
    });
    const reduced = ogreHits(session, () => 1);
    expect(goliathHp(session) - goliathHp(reduced.session)).toBe(
      damage - 1 - conModifier(session),
    );
    // A higher total reduces the damage to 0, never below.
    const stopped = ogreHits(session, () => 12);
    expect(goliathHp(stopped.session)).toBe(goliathHp(session));
  });

  test("each Reaction spends a use until none is left, and the sheet keeps them spent", () => {
    const battle = stoneBattle();
    let { session } = battle;
    for (let use = 1; use <= 3; use += 1) {
      const reduced = ogreHits(session, () => 1);
      expect(reduced.offered).toHaveLength(1);
      session = reduced.session;
    }
    const spent = ogreHits(session, () => 1);
    expect(spent.offered).toHaveLength(0);
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: battle.hero.sheet,
        battleSession: spent.session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ count: 3, expended: 3 });
  });

  // playing-the-game.md, Reactions: "it can't take another one until the start
  // of its next turn."
  test("a second hit before the Goliath's next turn is not offered", () => {
    const { session } = stoneBattle("class_fighter", [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
      monsterBattleInput(
        SECOND_OGRE.id,
        5,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ]);
    const first = ogreHits(session, () => 1);
    expect(first.offered).toHaveLength(1);
    const second = ogreHits(first.session, () => 1, SECOND_OGRE);
    expect(second.offered).toHaveLength(0);
  });

  // "When you take damage": a Baboon's Bite (animals.md, 1d4 − 1) that rolls
  // a 1 deals none.
  test("a hit that deals no damage is not offered", () => {
    const { session } = stoneBattle("class_fighter", [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_baboon")),
      ),
    ]);
    const bitten = ogreHits(session, () => 1, BABOON);
    expect(bitten.offered).toHaveLength(0);
    expect(goliathHp(bitten.session)).toBe(goliathHp(session));
  });

  // playing-the-game.md, Order of Application: adjustments first, then
  // Resistance. Rage gives Resistance to Bludgeoning damage.
  test("the reduction comes before a raging Goliath's Resistance", () => {
    const { session } = stoneBattle();
    const damage =
      goliathHp(session) - goliathHp(ogreHits(session, () => null).session);
    const raging = rages(stoneBattle("class_barbarian").session);
    const declined = ogreHits(raging, () => null);
    expect(goliathHp(raging) - goliathHp(declined.session)).toBe(
      Math.floor(damage / 2),
    );
    const reduced = ogreHits(raging, () => 1);
    expect(goliathHp(raging) - goliathHp(reduced.session)).toBe(
      Math.floor((damage - 1 - conModifier(raging)) / 2),
    );
  });

  test("a declined Reaction spends no use", () => {
    const { hero, session } = stoneBattle();
    const declined = ogreHits(session, () => null);
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: hero.sheet,
        battleSession: declined.session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ count: 3, expended: 0 });
  });
});

type Operation = Parameters<
  typeof settleBattleRuntimeTransaction
>[0]["operation"];

type Thunder = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
>;

/**
 * The Ogre's Greatclub hits the Goliath. Storm's Thunder, when offered, goes to `roll`,
 * which answers it with the 1d8 roll or declines with null. Returns the
 * Reactions offered, what the battle said to the roll, and the session after.
 */
function thunderAfterHit(
  before: BattleRuntimeSession,
  roll: (offered: Thunder) => readonly number[] | null,
  striker: Striker = OGRE,
  /** What is sent at first instead of the right roll, which follows once that is refused. */
  firstFills?: (right: BattleFill) => readonly BattleFill[],
): {
  readonly offered: readonly Thunder[];
  readonly refusals: readonly string[];
  readonly session: BattleRuntimeSession;
} {
  const session = strikerTurn(before, striker);
  const subject = attackOf(session, striker);
  if (subject === undefined) throw new Error(`No ${striker.attack} attack.`);
  let current = session;
  let transaction: BattlePendingTransaction | null = null;
  let operation: Operation = { kind: "ordinarySubject", subject, fills: [] };
  let rightOperation: Operation | undefined;
  const offered: Thunder[] = [];
  const refusals: string[] = [];
  let wrongFills = firstFills;
  for (;;) {
    const result = settleBattleRuntimeTransaction({
      session: current,
      transaction,
      operation,
    });
    if (result.tag === "settled")
      return { offered, refusals, session: result.session };
    if (result.tag === "invalid") {
      refusals.push(result.resolution.message);
      // A stray answer is followed by the right one, to the same question.
      if (
        rightOperation !== undefined &&
        firstFills !== undefined &&
        refusals.length === 1
      ) {
        operation = rightOperation;
        continue;
      }
      return { offered, refusals, session: current };
    }
    if (result.tag !== "needsHoles")
      throw new Error(`The attack stopped at ${result.tag}.`);
    current = result.resolution.session;
    transaction = result.transaction;
    const { frontier } = result.resolution.envelope;
    if (frontier.kind === "interruptDecision") {
      const choice = battleFrontierInterruptDecisionForState(
        current.state,
      )?.choices.find(
        (candidate): candidate is Thunder =>
          candidate.kind === "nestedProcedure" &&
          candidate.subject.command === "retaliationDamage" &&
          candidate.subject.reactorId === goliathId,
      );
      if (choice === undefined) throw new Error("No Reaction for the Goliath.");
      offered.push(choice);
      const results = roll(choice);
      const [rollHole] = choice.initialHoles;
      const { holeId } = frontier.decisionHole;
      const decides = (value: BattleInterruptDecision): Operation => ({
        kind: "interruptDecision",
        fill: { kind: "interruptDecision", holeId, value },
      });
      if (
        results === null ||
        rollHole === undefined ||
        choice.subject.command !== "retaliationDamage"
      ) {
        operation = decides({ kind: "decline", responderId: goliathId });
        continue;
      }
      const { procedureRef } = choice.subject;
      const answers = (fills: readonly BattleFill[]) =>
        decides({
          kind: "resolve",
          responderId: goliathId,
          choice: { kind: "retaliationDamage", procedureRef, fills },
        });
      const right: BattleFill = {
        kind: "rolledDice",
        holeId: rollHole.holeId,
        value: [{ results: results.map((r) => DieRollResult(r)) }],
      };
      rightOperation = answers([right]);
      operation = answers(wrongFills?.(right) ?? [right]);
      wrongFills = undefined;
      continue;
    }
    const [hole] = frontier.holes;
    if (hole === undefined) throw new Error("No hole is open.");
    operation = {
      kind: "ordinarySubject",
      subject: frontier.replaySubject,
      fills: [
        hole.kind === "targetChoice"
          ? attackTargetFill(hole, striker.id, goliathId, striker.attack)
          : hole.kind === "attackRoll"
            ? attackRollFill(hole, {
                total: 25,
                naturalD20: 15,
              })
            : hole.kind === "rolledDice" && "damageDice" in hole
              ? damageRollFillWithGroups(
                  hole,
                  hole.damageDice.groups.map(({ dice }) =>
                    Array.from({ length: Number(dice) }, () => striker.face),
                  ),
                )
              : answer(hole, () => false, []),
      ],
    };
  }
}

function stormBattle(opponent = "stat_block_ogre") {
  const hero = goliath(5, "storms_thunder");
  return {
    hero,
    session: battleSessionFromSheets({
      battleIdText: "battle:goliath-storms-thunder",
      characters: [hero],
      monsters: [
        monsterBattleInput(opponentId, 10, srdStatBlock(statBlockId(opponent))),
      ],
    }),
  };
}

const STRAY_ANSWER =
  "Fills must answer the questions of Storm's Thunder's damage.";

const ogreHp = (session: BattleRuntimeSession) =>
  Number(requireCombatant(session.state, opponentId).hp);

describe("Storm's Thunder (SRD 5.2.1 character-origins.md:273)", () => {
  test("the sheet and the battle count its uses", () => {
    const { hero, session } = stormBattle();
    expect(giantAncestryUses(hero.sheet)).toMatchObject({
      count: 3,
      expended: 0,
    });
    expect(
      session.context.characters
        .get(goliathId)
        ?.unitProcedureOwnership.some(
          (entry) => entry.unitId === GIANT_ANCESTRY,
        ),
    ).toBe(true);
  });

  // "you can take a Reaction to deal 1d8 Thunder damage to that creature."
  test("the Reaction deals the 1d8 roll as Thunder damage to the creature that damaged the Goliath", () => {
    const { session } = stormBattle();
    const thundered = thunderAfterHit(session, () => [5]);
    expect(thundered.offered).toHaveLength(1);
    expect(thundered.offered[0]?.initialHoles[0]?.label).toBe(
      "Storm's Thunder: the 1d8 roll of the Thunder damage to the creature that dealt this damage",
    );
    expect(ogreHp(session) - ogreHp(thundered.session)).toBe(5);
    const declined = thunderAfterHit(session, () => null);
    expect(declined.offered).toHaveLength(1);
    expect(ogreHp(declined.session)).toBe(ogreHp(session));
  });

  // monsters-A-Z.md, Earth Elemental: "Vulnerabilities Thunder"; Slam "Hit:
  // 14 (2d8 + 5) Bludgeoning damage". rules-glossary.md:1529: "damage of that
  // type is doubled against you".
  test("the Thunder damage is doubled against a creature with Vulnerability to it", () => {
    const { session } = stormBattle("stat_block_earth_elemental");
    const slam: Striker = { id: opponentId, attack: "Slam", face: 2 };
    const thundered = thunderAfterHit(session, () => [5], slam);
    expect(thundered.offered).toHaveLength(1);
    expect(ogreHp(session) - ogreHp(thundered.session)).toBe(10);
  });

  // spells.md, Gaseous Form: "the target can't attack or cast spells".
  // Storm's Thunder is neither (ASSUMPTIONS.md A224).
  test("a Goliath in the form of a misty cloud takes it", () => {
    const { session } = stormBattle();
    const misty = battleRuntimeSessionForTest({
      context: session.context,
      state: withMistCloudForm(session.state, goliathId),
    });
    const thundered = thunderAfterHit(misty, () => [5]);
    expect(thundered.offered).toHaveLength(1);
    expect(ogreHp(misty) - ogreHp(thundered.session)).toBe(5);
  });

  test("a roll the d8 can't make is refused", () => {
    const { session } = stormBattle();
    expect(thunderAfterHit(session, () => [9]).refusals).toEqual([
      "Storm's Thunder needs one roll of its 1d8.",
    ]);
    expect(thunderAfterHit(session, () => [1, 2]).refusals).toEqual([
      "Storm's Thunder needs one roll of its 1d8.",
    ]);
  });

  const holeId = BattleHoleIdSchema.make("no-such-question");
  const straySave: BattleFill = {
    kind: "concentrationSavingThrow",
    holeId,
    value: { succeeded: true, withoutRoll: true },
  };
  test.each<[string, (right: BattleFill) => readonly BattleFill[], string]>([
    [
      "a roll",
      (right) => (right.kind === "rolledDice" ? [{ ...right, holeId }] : []),
      "Fills sent with this Reaction must answer its questions.",
    ],
    [
      "a Concentration save",
      () => [straySave],
      "No open question asks for this Concentration Saving Throw. Answer the current question.",
    ],
    [
      "a Concentration save beside the right roll",
      (right) => [right, straySave],
      STRAY_ANSWER,
    ],
  ])(
    "%s that answers no question is refused, and the Reaction stays answerable",
    (_name, firstFills, refusal) => {
      const { session } = stormBattle();
      const thundered = thunderAfterHit(session, () => [5], OGRE, firstFills);
      expect(thundered.refusals).toEqual([refusal]);
      expect(ogreHp(session) - ogreHp(thundered.session)).toBe(5);
    },
  );

  test("a stray roll that comes after the Reaction was taken is refused, alone or with the right roll", () => {
    const { session: storm } = stormBattle();
    const start = battleRuntimeSessionForTest({
      ...storm,
      state: withSyntheticConcentration(storm.state, opponentId),
    });
    const session = strikerTurn(start, OGRE);
    const strike = attackOf(session, OGRE);
    if (strike === undefined) throw new Error("No Greatclub attack.");
    const table = battleTable(session);
    const target = attackTargetFill(
      table.hole(table.answer(strike), "targetChoice"),
      opponentId,
      goliathId,
      OGRE.attack,
    );
    const hit = attackRollFill(
      table.hole(table.answer(strike, target), "attackRoll"),
      { total: 25, naturalD20: 15 },
    );
    const clubbed = damageRollFillWithGroups(
      table.hole(table.answer(strike, hit), "rolledDice"),
      [[OGRE.face, OGRE.face]],
    );
    const window = table.answer(strike, clubbed);
    const choice =
      window.kind === "interruptDecision" ? window.choices[0] : undefined;
    if (
      window.kind !== "interruptDecision" ||
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "retaliationDamage"
    )
      throw new Error("No Reaction for the Goliath.");
    const asked = table.decide({
      kind: "interruptDecision",
      holeId: window.decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: goliathId,
        choice: {
          kind: "retaliationDamage",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      },
    });
    const right: BattleFill = {
      kind: "rolledDice",
      holeId: table.hole(asked, "rolledDice").holeId,
      value: [{ results: [DieRollResult(5)] }],
    };
    const stray = { ...right, holeId };
    for (const fills of [[stray], [right, stray]])
      expect(table.tryAnswer(choice.subject, ...fills)).toMatchObject({
        tag: "invalid",
        resolution: {
          message: "Fills sent with this Reaction must answer its questions.",
        },
      });
    const save = table.hole(
      table.answer(choice.subject, right),
      "concentrationSavingThrow",
    );
    expect(save).toMatchObject({ combatantId: opponentId, damageAmount: 5 });
    expect(
      table.tryAnswer(choice.subject, { ...straySave, holeId: save.holeId }),
    ).toMatchObject({ tag: "settled" });
  });

  // spells.md, Resilient Sphere: "Nothing ... can pass through the barrier".
  test("an Enclosing barrier between the two leaves nothing to react to", () => {
    const { session } = stormBattle();
    const distanceOfHit = factsOfAttack(session, OGRE);
    const offered = (state: BattleRuntimeSession["state"]) => {
      const damaged = openAfterDamageSequenceInterruptWindow({
        state,
        subject: {
          tag: "runtimeCommand",
          actorId: goliathId,
          command: "endTurn",
        },
        events: [
          {
            damageSourceId: opponentId,
            damagedId: goliathId,
            damageAmount: damageAmount(3),
            reactionSpellTargetFacts: distanceOfHit,
          },
        ],
        objectDamages: [],
        objectIgnitions: [],
        droppedObjects: [],
        handledInterruptTrigger: undefined,
      });
      return damaged.tag === "needsHoles";
    };
    expect(offered(session.state)).toBe(true);
    expect(offered(withEnclosingBarrier(session.state, opponentId))).toBe(
      false,
    );
  });

  test("each Reaction spends a use until none is left, and the sheet keeps them spent", () => {
    const battle = stormBattle();
    let { session } = battle;
    for (let use = 1; use <= 3; use += 1) {
      const thundered = thunderAfterHit(session, () => [1]);
      expect(thundered.offered).toHaveLength(1);
      session = thundered.session;
    }
    const spent = thunderAfterHit(session, () => [1]);
    expect(spent.offered).toHaveLength(0);
    const settled = requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet: battle.hero.sheet,
        battleSession: spent.session,
        combatantId: goliathId,
        unitLibrary,
      }),
    );
    expect(giantAncestryUses(settled)).toMatchObject({ count: 3, expended: 3 });
  });
});
