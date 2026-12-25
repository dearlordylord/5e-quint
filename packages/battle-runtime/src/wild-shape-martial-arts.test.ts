// .references/srd-5.2.1/classes.md:3580 (Wild Shape): "Your game statistics are
// replaced by the Beast's stat block, but you retain ... class features".
// classes.md:5141-5143 (Martial Arts): "You can roll 1d6 in place of the normal
// damage of your Unarmed Strike or Monk weapons." "You can use your Dexterity
// modifier instead of your Strength modifier for the attack and damage rolls of
// your Unarmed Strikes and Monk weapons." ASSUMPTIONS.md A197.
import { describe, expect, test } from "vitest";
import {
  type BoundSupportedAttackActionOption,
  attackExecutionSelectionForOption,
} from "./battle-action-options.ts";
import {
  attackActionOptionsForActor,
  martialArtsBonusUnarmedStrikeActionOptionsForActor,
} from "./battle-reducer/attack-damage-apply.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state-queries.ts";
import { activeDruidWildShape } from "./battle-reducer/druid-wild-shape.ts";
import { battleObjectId } from "./identity.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { readiedAttackOption } from "./battle-reducer/ready.ts";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import {
  battleId,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  discoverBattleActCandidates,
  endTurn,
  fighterId,
  goblinId,
  readyDeclarationFillForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testUnarmedStrikeDieAttack,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import { statBlockProcedureBinding } from "./stat-block-execution-state.ts";
import {
  attackHitFills,
  chosenElementalFury,
} from "./elemental-fury.test-support.ts";
import {
  assumeForm,
  druidMonkBattle,
} from "./wild-shape-empowered-strikes.test-support.ts";

type Form = Parameters<typeof assumeForm>[1];

function inForm(form: Form, martialArts: boolean): BattleState {
  return assumeForm(druidMonkBattle({ form, martialArts }), form);
}

/** Each attack of the character in its form, by kind and procedure. */
function attacksInForm(state: BattleState, inAForm = true) {
  const actor = state.combatants.get(fighterId);
  if (!isCharacterBattleCreatureState(actor)) {
    throw new Error("Expected the Druid Monk.");
  }
  const wildShape = activeDruidWildShape(state, actor);
  if (inAForm && wildShape === null) throw new Error("Expected the form.");
  const procedureOf = (attack: BoundSupportedAttackActionOption) =>
    attack.kind === "statBlockAttack" && wildShape !== null
      ? statBlockProcedureBinding(
          wildShape.admission.execution,
          attack.procedureRef,
        )?.procedure.kind
      : attack.kind;
  return attackActionOptionsForActor(state, fighterId).map((attack) => ({
    kind: attack.kind,
    procedure: procedureOf(attack),
    attack,
  }));
}

/** The numbers of a Monk's Unarmed Strike. */
function strikeNumbers(attack: BoundSupportedAttackActionOption) {
  if (attack.kind !== "unarmedStrike") {
    throw new Error(`Expected a Monk's Unarmed Strike, not ${attack.kind}.`);
  }
  return {
    attackAbility: attack.attackAbility,
    attackBonus: Number(attack.attackBonus),
    damageAbilityModifier: Number(attack.damageAbilityModifier),
    damage: attack.effect.kind === "damage" ? attack.effect.damage : undefined,
  };
}

const D4 = {
  kind: "mechanicalReplacement",
  dice: 1,
  dieSize: 4,
  damageType: "bludgeoning",
};

describe("a Druid 2 / Monk 6 in a Wild Shape form", () => {
  // animals.md:5822 (Spider): Str 2 (-4), Dex 14 (+2), CR 0, PB +2. The
  // character's own strike uses a Str of 8 and a +5 attack bonus (the seed's).
  test("strikes with the Spider's Dexterity, its Proficiency Bonus and the Martial Arts die", () => {
    const strikes = attacksInForm(inForm("stat_block_spider", true)).filter(
      ({ procedure }) => procedure === "unarmedStrike",
    );
    expect(strikes.map(({ kind }) => kind)).toEqual(["unarmedStrike"]);
    expect(strikeNumbers(strikes[0]!.attack)).toEqual({
      attackAbility: "dex",
      attackBonus: 4,
      damageAbilityModifier: 2,
      damage: D4,
    });
  });

  // animals.md (Wolf): Str 14 (+2), Dex 15 (+2), CR 1/4, PB +2. A tie keeps
  // Strength.
  test("keeps the Wolf's Strength when its Dexterity is no better", () => {
    const [strike] = attacksInForm(inForm("stat_block_wolf", true)).filter(
      ({ procedure }) => procedure === "unarmedStrike",
    );
    expect(strikeNumbers(strike!.attack)).toMatchObject({
      attackAbility: "str",
      attackBonus: 4,
      damageAbilityModifier: 2,
    });
  });

  // classes.md:5131 (Martial Arts): "Monk weapons ... Simple Melee weapons and
  // Martial Melee weapons that have the Light property." A Bite is neither.
  test("keeps the Spider's Bite as the stat block prints it", () => {
    const bites = (martialArts: boolean) =>
      attacksInForm(inForm("stat_block_spider", martialArts))
        .filter(({ procedure }) => procedure !== "unarmedStrike")
        .map(({ kind, attack }) => ({ kind, attack }));
    expect(bites(true)).toEqual(bites(false));
    expect(bites(true).length).toBeGreaterThan(0);
    expect(bites(true).every(({ kind }) => kind === "statBlockAttack")).toBe(
      true,
    );
  });

  // classes.md:5139 (Bonus Unarmed Strike): "You can make an Unarmed Strike as a
  // Bonus Action." The form's numbers replace the character's.
  test("makes the Martial Arts Bonus Unarmed Strike with the form's numbers", () => {
    const state = inForm("stat_block_spider", true);
    const bonusStrikes = martialArtsBonusUnarmedStrikeActionOptionsForActor(
      state,
      fighterId,
    );
    expect(bonusStrikes.map(strikeNumbers)).toEqual([
      {
        attackAbility: "dex",
        attackBonus: 4,
        damageAbilityModifier: 2,
        damage: D4,
      },
    ]);
  });

  test("without Martial Arts, keeps the form's own Unarmed Strike", () => {
    const strikes = attacksInForm(inForm("stat_block_spider", false)).filter(
      ({ procedure }) => procedure === "unarmedStrike",
    );
    expect(strikes.map(({ kind }) => kind)).toEqual(["statBlockAttack"]);
    expect(
      martialArtsBonusUnarmedStrikeActionOptionsForActor(
        inForm("stat_block_spider", false),
        fighterId,
      ),
    ).toEqual([]);
  });
});

const PRIMAL_STRIKE_CLASS_LEVELS = [
  { className: "druid", level: 7 },
  { className: "monk", level: 1 },
] as const;

/** A Druid 7 / Monk 1 who chose Primal Strike, in Spider form. */
function primalStrikeMonkInSpiderForm(): BattleState {
  const primalStrike = chosenElementalFury(
    "primal_strike",
    PRIMAL_STRIKE_CLASS_LEVELS,
  );
  const martialArts = unitLibrary.requireUnit("monk_martial_arts");
  const session = startBattleSessionRight({
    battleId: battleId("wild-shape-martial-arts-primal-strike"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: PRIMAL_STRIKE_CLASS_LEVELS,
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: [
          assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_spider"),
          ),
        ],
        unarmedStrike: testUnarmedStrikeDieAttack(),
        selectedLoadout: {},
        unitFeatures: [
          primalStrike.feature,
          characterBattleFeatureInitForTest(martialArts, [
            { className: "monk", level: classLevel(1) },
          ]),
        ],
        characterUnitRefs: [
          primalStrike.unitRef,
          supportedBattleUnitRef(martialArts),
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  return assumeForm(session, "stat_block_spider");
}

/** The questions a hit with the character's attack asks next. */
function questionsAfterHit(state: BattleState, monksStrike: boolean) {
  const subject = discoverBattleActCandidates(state)
    .map((act) => act.subject)
    .find(
      (candidate) =>
        candidate.tag === "action" &&
        candidate.action === "attack" &&
        candidate.actorId === fighterId &&
        (candidate.attackAbility !== undefined) === monksStrike,
    );
  if (subject?.tag !== "action" || subject.action !== "attack") {
    throw new Error("Expected the attack.");
  }
  const result = resolveBattleSubject({
    state,
    subject,
    fills: attackHitFills(state, subject),
  });
  return result.tag === "needsHoles"
    ? battleResolutionHolesForTest(result).map((hole) => hole.kind)
    : [];
}

// classes.md:3612 (Primal Strike): "when you hit a creature with an attack roll
// using a weapon or a Beast form's attack in Wild Shape". The Monk's strike is
// the character's own Unarmed Strike, not the form's attack (A197).
describe("Primal Strike in a Wild Shape form with Martial Arts", () => {
  test("is offered at a hit with the Spider's Bite", () => {
    expect(questionsAfterHit(primalStrikeMonkInSpiderForm(), false)).toContain(
      "triggeredUseDecision",
    );
  });

  test("isn't offered at a hit with the Monk's Unarmed Strike", () => {
    const questions = questionsAfterHit(primalStrikeMonkInSpiderForm(), true);
    expect(questions).toContain("rolledDice");
    expect(questions).not.toContain("triggeredUseDecision");
  });
});

/** The character's Unarmed Strike now, in the form or out of it. */
function ownStrike(state: BattleState): BoundSupportedAttackActionOption {
  const strike = attacksInForm(state, false).find(
    ({ kind }) => kind === "unarmedStrike",
  )?.attack;
  if (strike === undefined) throw new Error("Expected the Unarmed Strike.");
  return strike;
}

/** The character readies the attack against the creature that comes near. */
function readies(
  state: BattleState,
  attack: BoundSupportedAttackActionOption,
): BattleState {
  const subject = {
    tag: "action",
    actorId: fighterId,
    action: "ready",
  } as const;
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "readyDeclaration",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        readyDeclarationFillForTest(hole, "the Skeleton comes near", {
          kind: "attack",
          selection: attackExecutionSelectionForOption(attack),
        }),
      ],
    }),
  ).state;
}

/** The character leaves its form with a Bonus Action. */
function leavesForm(state: BattleState): BattleState {
  const subject = discoverBattleActCandidates(state).find(
    ({ subject: candidate }) =>
      candidate.tag === "druidWildShape" && candidate.action === "dismiss",
  )?.subject;
  if (subject === undefined) throw new Error("Expected to leave the form.");
  return requireResolved(resolveBattleSubject({ state, subject, fills: [] }))
    .state;
}

// rules-glossary.md (Ready): the readied action is taken when its trigger
// occurs. The Monk's Unarmed Strike is the same strike in and out of the form
// (A197), so it is released with the numbers the character has then. A182 still
// holds for the form's own attacks.
describe("a readied Unarmed Strike when the form starts or ends", () => {
  test("readied before the Spider form, it strikes with the Spider's Dexterity", () => {
    const session = druidMonkBattle({
      form: "stat_block_spider",
      martialArts: true,
    });
    const strike = ownStrike(session.state);
    expect(strikeNumbers(strike)).toMatchObject({ attackAbility: "str" });
    const readied = readies(session.state, strike);
    const shaped = assumeForm(
      battleRuntimeSessionForTest({ ...session, state: readied }),
      "stat_block_spider",
    );
    const later = requireResolved(
      endTurn({ state: shaped, actorId: fighterId }),
    ).state;
    const released = readiedAttackOption(
      later,
      fighterId,
      goblinId,
      strike.procedureRef,
    );
    expect(released && strikeNumbers(released)).toMatchObject({
      attackAbility: "dex",
      attackBonus: 4,
    });
  });

  test("readied in the Spider form, it strikes with the character's own numbers once the form ends", () => {
    // The form took the Bonus Action of the turn it started, so the character
    // leaves it on its next turn.
    const nextTurn = [fighterId, goblinId].reduce(
      (state, actorId) => requireResolved(endTurn({ state, actorId })).state,
      inForm("stat_block_spider", true),
    );
    const strike = ownStrike(nextTurn);
    expect(strikeNumbers(strike)).toMatchObject({ attackAbility: "dex" });
    const later = requireResolved(
      endTurn({
        state: leavesForm(readies(nextTurn, strike)),
        actorId: fighterId,
      }),
    ).state;
    const released = readiedAttackOption(
      later,
      fighterId,
      goblinId,
      strike.procedureRef,
    );
    expect(released && strikeNumbers(released)).toMatchObject({
      attackAbility: "str",
      attackBonus: 5,
    });
  });
});

const LEATHER_ARMOR = {
  armor: {
    itemId: battleObjectId("armor:armor_leather"),
    unitId: unitId("armor_leather"),
  },
};

// classes.md:5130 (Martial Arts): "while you are unarmed or wielding only Monk
// weapons and you aren't wearing armor or wielding a Shield". classes.md, Wild
// Shape: "Equipment that merges with the form has no effect while you're in
// that form."
test.each([
  { disposition: "merges", expected: "unarmedStrike" },
  { disposition: "worn", expected: "statBlockAttack" },
] as const)(
  "Leather Armor that $disposition with the Spider form gives an Unarmed Strike of kind $expected",
  ({ disposition, expected }) => {
    const state = assumeForm(
      druidMonkBattle({
        form: "stat_block_spider",
        martialArts: true,
        selectedLoadout: LEATHER_ARMOR,
      }),
      "stat_block_spider",
      disposition,
    );
    expect(
      attacksInForm(state)
        .filter(({ procedure }) => procedure === "unarmedStrike")
        .map(({ kind }) => kind),
    ).toEqual([expected]);
    expect(
      martialArtsBonusUnarmedStrikeActionOptionsForActor(state, fighterId),
    ).toHaveLength(expected === "unarmedStrike" ? 1 : 0);
  },
);
