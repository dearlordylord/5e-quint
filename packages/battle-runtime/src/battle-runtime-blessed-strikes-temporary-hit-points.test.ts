// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.class-cantrip-damage-modifier
import { Hp, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  attackRollFill,
  requireResolved,
  syntheticClassFeatureForTest,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
} from "./index.ts";
import {
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

const FIRE_BOLT_UNIT_ID = "fire_bolt";
const ALLY_ID = combatantId("blessed-strikes-ally");
const TARGET_HP = 40;
// Twice the Wisdom modifier of a Wisdom 16 caster.
const GRANTED = 6;

type RecipientFillValue = Extract<
  BattleFill,
  { readonly kind: "cantripDamageTemporaryHitPointsRecipient" }
>["value"];

/** A battle whose caster is a Cleric who chose Potent Spellcasting. */
function potentSpellcastingClericBattle(input: {
  readonly clericLevel: number;
  readonly cantripId?: string;
  readonly casterTempHp?: number;
  readonly wisdom?: number;
}) {
  const classLevels = [
    { className: "cleric", level: input.clericLevel },
  ] as const;
  const blessedStrikes = unitLibrary.requireUnit("cleric_blessed_strikes");
  if (blessedStrikes.kind !== "class_feature") {
    throw new Error("Expected Blessed Strikes to be a class feature.");
  }
  const potent = syntheticClassFeatureForTest(blessedStrikes, classLevels, {
    kind: "classFeatureOption",
    optionId: "potent_spellcasting",
  });
  const session = spellBattle({
    cantrips: [spellRecord(input.cantripId ?? sacredFlameUnitId)],
    casterClassLevels: classLevels,
    casterSpellcastingSourceClassName: "cleric",
    casterD20Statistics: testCharacterD20Statistics({
      wis: input.wisdom ?? 16,
    }),
    casterUnitRefs: [potent.unitRef],
    casterUnitFeatures: [potent.feature],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds: [ALLY_ID],
  });
  if (input.casterTempHp === undefined) {
    return { session, state: session.state };
  }
  const caster = requireCombatant(session.state, spellCasterId);
  return {
    session,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellCasterId, {
        ...caster,
        tempHp: Hp(input.casterTempHp),
      }),
    },
  };
}

/** The battle's session, for discovering acts, and its state, for resolving them. */
type Battle = ReturnType<typeof potentSpellcastingClericBattle>;

/** The three dice a cantrip rolls at character level 14 or 13, each showing 4. */
function damageRollOfFours(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): BattleFill {
  return damageRollFillWithGroups(hole, [[4, 4, 4]]);
}

/** The fills that take Sacred Flame through its saving throw and any damage roll. */
function sacredFlameFills(
  battle: Battle,
  saveSucceeds: boolean,
): readonly BattleFill[] {
  const act = spellAct({
    session: battle.session,
    spellId: sacredFlameUnitId,
  });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    sacredFlameUnitId,
    spellCasterId,
    spellTargetId,
  );
  const saveFill = savingThrowOutcomeFill(
    requireResultHole(
      resolveBattleSubject({
        state: battle.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    ),
    [
      {
        targetId: spellTargetId,
        succeeded: saveSucceeds,
        withoutRoll: true as const,
      },
    ],
  );
  // Sacred Flame rolls no damage on a successful save.
  if (saveSucceeds) return [targetFill, saveFill];
  const damageRoll = requireResultHole(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  return [targetFill, saveFill, damageRollOfFours(damageRoll)];
}

/** Fire Bolt's target and attack roll fills, as a hit or a miss. */
function fireBoltAttackFills(
  battle: Battle,
  hits: boolean,
): readonly BattleFill[] {
  const act = spellAct({
    session: battle.session,
    spellId: FIRE_BOLT_UNIT_ID,
  });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    FIRE_BOLT_UNIT_ID,
    spellCasterId,
    spellTargetId,
  );
  const attackRoll = attackRollFill(
    requireResultHole(
      resolveBattleSubject({
        state: battle.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    ),
    hits ? { total: 25, naturalD20: 15 } : { total: 2, naturalD20: 2 },
  );
  return [targetFill, attackRoll];
}

/** The fills that take Fire Bolt through a hit and its damage roll. */
function fireBoltHitFills(battle: Battle): readonly BattleFill[] {
  const fills = fireBoltAttackFills(battle, true);
  const damageRoll = requireResultHole(
    castWith(battle, FIRE_BOLT_UNIT_ID, fills),
    "rolledDice",
  );
  return [...fills, damageRollOfFours(damageRoll)];
}

function castWith(
  battle: Battle,
  spellId: string,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  return resolveBattleSubject({
    state: battle.state,
    subject: spellAct({ session: battle.session, spellId }).subject,
    fills,
  });
}

function recipientFill(
  result: BattleResolutionResult,
  value: RecipientFillValue,
): BattleFill {
  const hole = requireResultHole(
    result,
    "cantripDamageTemporaryHitPointsRecipient",
  );
  return {
    kind: "cantripDamageTemporaryHitPointsRecipient",
    holeId: hole.holeId,
    value,
  };
}

/** Sacred Flame on a failed save, giving the Temporary Hit Points as filled. */
function sacredFlameGiving(value: RecipientFillValue, casterTempHp?: number) {
  const battle = potentSpellcastingClericBattle({
    clericLevel: 14,
    ...(casterTempHp === undefined ? {} : { casterTempHp }),
  });
  const fills = sacredFlameFills(battle, false);
  const asked = castWith(battle, sacredFlameUnitId, fills);
  return {
    asked,
    result: castWith(battle, sacredFlameUnitId, [
      ...fills,
      recipientFill(asked, value),
    ]),
    battle,
    fills,
  };
}

describe("battle runtime: Improved Blessed Strikes Potent Spellcasting Temporary Hit Points", () => {
  test("asks a Cleric 14 whom to give twice their Wisdom modifier after a Cleric cantrip deals damage", () => {
    const { asked } = sacredFlameGiving({ kind: "self" });

    expect(
      requireResultHole(asked, "cantripDamageTemporaryHitPointsRecipient"),
    ).toMatchObject({
      casterId: spellCasterId,
      grantedTemporaryHitPoints: GRANTED,
      recipientRangeFeet: 60,
    });
    // Every other creature, never the caster.
    expect(
      requireResultHole(asked, "cantripDamageTemporaryHitPointsRecipient")
        .otherCreatureChoices,
    ).toEqual([spellTargetId, ALLY_ID]);
  });

  test("gives the Temporary Hit Points to the caster", () => {
    const state = requireResolved(
      sacredFlameGiving({ kind: "self" }).result,
    ).state;

    expect(Number(requireCombatant(state, spellCasterId).tempHp)).toBe(GRANTED);
    // 3d8 at character level 14, rolled as fours, plus Wisdom +3.
    expect(Number(requireCombatant(state, spellTargetId).hp)).toBe(
      TARGET_HP - 15,
    );
  });

  test("gives the Temporary Hit Points to another creature within 60 feet", () => {
    const state = requireResolved(
      sacredFlameGiving({
        kind: "otherCreature",
        targetId: ALLY_ID,
        distanceFeet: movementFeet(60),
      }).result,
    ).state;

    expect(Number(requireCombatant(state, ALLY_ID).tempHp)).toBe(GRANTED);
    expect(Number(requireCombatant(state, spellCasterId).tempHp)).toBe(0);
  });

  test("refuses a creature farther than 60 feet away", () => {
    const { result } = sacredFlameGiving({
      kind: "otherCreature",
      targetId: ALLY_ID,
      distanceFeet: movementFeet(61),
    });

    expect(result.tag).toBe("invalid");
  });

  test("gives nothing when the caster declines", () => {
    const state = requireResolved(
      sacredFlameGiving({ kind: "decline" }).result,
    ).state;

    expect(Number(requireCombatant(state, spellCasterId).tempHp)).toBe(0);
    expect(Number(requireCombatant(state, ALLY_ID).tempHp)).toBe(0);
  });

  test("lets a recipient who has Temporary Hit Points keep them", () => {
    const { result, battle, fills } = sacredFlameGiving({ kind: "self" }, 10);
    const choice = requireResultHole(result, "temporaryHitPointChoice");
    expect(choice).toMatchObject({
      recipientId: spellCasterId,
      existingTemporaryHitPoints: 10,
      grantedTemporaryHitPoints: GRANTED,
    });

    const kept = requireResolved(
      castWith(battle, sacredFlameUnitId, [
        ...fills,
        recipientFill(castWith(battle, sacredFlameUnitId, fills), {
          kind: "self",
        }),
        {
          kind: "temporaryHitPointChoice",
          holeId: choice.holeId,
          value: "keepExisting",
        },
      ]),
    ).state;
    expect(Number(requireCombatant(kept, spellCasterId).tempHp)).toBe(10);
  });

  test("lets a recipient who has Temporary Hit Points replace them", () => {
    const { result, battle, fills } = sacredFlameGiving({ kind: "self" }, 2);
    const choice = requireResultHole(result, "temporaryHitPointChoice");

    const replaced = requireResolved(
      castWith(battle, sacredFlameUnitId, [
        ...fills,
        recipientFill(castWith(battle, sacredFlameUnitId, fills), {
          kind: "self",
        }),
        {
          kind: "temporaryHitPointChoice",
          holeId: choice.holeId,
          value: "replaceWithGranted",
        },
      ]),
    ).state;
    expect(Number(requireCombatant(replaced, spellCasterId).tempHp)).toBe(
      GRANTED,
    );
  });

  test("grants nothing when twice the Wisdom modifier is 0", () => {
    const battle = potentSpellcastingClericBattle({
      clericLevel: 14,
      wisdom: 10,
    });

    const result = castWith(
      battle,
      sacredFlameUnitId,
      sacredFlameFills(battle, false),
    );
    expect(result.tag).toBe("resolved");
    expect(
      Number(
        requireCombatant(requireResolved(result).state, spellCasterId).tempHp,
      ),
    ).toBe(0);
  });

  test("grants nothing when the cantrip deals no damage", () => {
    const battle = potentSpellcastingClericBattle({ clericLevel: 14 });

    const state = requireResolved(
      castWith(battle, sacredFlameUnitId, sacredFlameFills(battle, true)),
    ).state;
    expect(Number(requireCombatant(state, spellCasterId).tempHp)).toBe(0);
  });

  test("grants nothing below Cleric level 14", () => {
    const battle = potentSpellcastingClericBattle({ clericLevel: 13 });

    const state = requireResolved(
      castWith(battle, sacredFlameUnitId, sacredFlameFills(battle, false)),
    ).state;
    expect(Number(requireCombatant(state, spellCasterId).tempHp)).toBe(0);
  });

  test("refuses a recipient fill when no grant was offered", () => {
    const offered = sacredFlameGiving({ kind: "self" }).asked;
    const battle = potentSpellcastingClericBattle({ clericLevel: 13 });

    expect(
      castWith(battle, sacredFlameUnitId, [
        ...sacredFlameFills(battle, false),
        recipientFill(offered, { kind: "self" }),
      ]).tag,
    ).toBe("invalid");
  });

  test("offers the Temporary Hit Points after a Cleric spell attack cantrip hits", () => {
    const battle = potentSpellcastingClericBattle({
      clericLevel: 14,
      cantripId: FIRE_BOLT_UNIT_ID,
    });
    const fills = fireBoltHitFills(battle);
    const asked = castWith(battle, FIRE_BOLT_UNIT_ID, fills);

    const state = requireResolved(
      castWith(battle, FIRE_BOLT_UNIT_ID, [
        ...fills,
        recipientFill(asked, { kind: "self" }),
      ]),
    ).state;
    expect(Number(requireCombatant(state, spellCasterId).tempHp)).toBe(GRANTED);
  });

  test("refuses a recipient fill on a missed spell attack", () => {
    const battle = potentSpellcastingClericBattle({
      clericLevel: 14,
      cantripId: FIRE_BOLT_UNIT_ID,
    });
    const hitFills = fireBoltHitFills(battle);
    const offered = castWith(battle, FIRE_BOLT_UNIT_ID, hitFills);
    const missFills = fireBoltAttackFills(battle, false);

    expect(castWith(battle, FIRE_BOLT_UNIT_ID, missFills).tag).toBe("resolved");
    expect(
      castWith(battle, FIRE_BOLT_UNIT_ID, [
        ...missFills,
        recipientFill(offered, { kind: "self" }),
      ]).tag,
    ).toBe("invalid");
  });

  test("refuses a recipient fill for a cantrip that deals no damage", () => {
    const offered = sacredFlameGiving({ kind: "self" }).asked;
    const battle = potentSpellcastingClericBattle({ clericLevel: 14 });

    expect(
      castWith(battle, sacredFlameUnitId, [
        ...sacredFlameFills(battle, true),
        recipientFill(offered, { kind: "self" }),
      ]).tag,
    ).toBe("invalid");
  });
});
