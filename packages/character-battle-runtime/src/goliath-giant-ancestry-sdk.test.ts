// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY species_goliath_giant_ancestry
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-GOLIATH-GIANT-ANCESTRY-AFTER-HIT species_goliath_giant_ancestry
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.species-ancestry-benefit-choice
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.giant-ancestry-after-hit
import {
  combatantConditions,
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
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
import { describe, expect, test } from "vitest";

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

/** A real-catalog Goliath Fighter of `level` with the benefit, Stone's Endurance by default. */
function goliath(level: number, benefit = "stones_endurance", id = goliathId) {
  const fighter = classUnitId(unitId("class_fighter"));
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:goliath-giant-ancestry-${benefit}-${level}`,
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
      giantAncestry: { kind: "giantAncestry", benefitId: "stones_endurance" },
    });
  });

  // No battle runs Stone's Endurance yet, so a battle offers no act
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
