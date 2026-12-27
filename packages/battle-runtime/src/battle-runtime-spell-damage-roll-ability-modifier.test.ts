// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH575-ELEMENTAL-AFFINITY-DAMAGE-ROLL-MODIFIER sorcerer_elemental_affinity
import {
  battleObjectId,
  DieRollResult,
  Hp,
  Index,
  movementFeet,
  resourceCount,
  Round,
  type DamageType,
} from "@dnd/shared/types";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
} from "./elemental-affinity.test-support.ts";
import {
  empoweredEvocationUnitRef,
  WIZARD_CLASS_LEVELS,
} from "./empowered-evocation.test-support.ts";
import {
  armorClass,
  attackRollFill,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleResolutionHolesForTest,
  objectTargetFill,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleSpellDamageRollAbilityModifierUse,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleTurnAnchor } from "./active-effect/types.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { spellDamageRollAbilityModifierBindings } from "./character-execution-queries.ts";
import {
  acidArrowUnitId,
  chromaticOrbUnitId,
  fireballUnitId,
  scorchingRayUnitId,
  shatterUnitId,
  flameStrikeUnitId,
  heatMetalUnitId,
  iceKnifeUnitId,
  magicMissileUnitId,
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
  damageTypeChoiceFill,
  savingThrowOutcomeFill,
  bonusSpellAct,
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
} from "./index.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { reopenedCast } from "./spell-cast-reactions.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { battleMechanicalFrontier } from "./battle-mechanical-frontier.ts";
import { TRANSMUTED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic-transmuted-facts.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { EMPOWERED_SPELL_REROLL_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE } from "./battle-reducer/spell-reroll-issues.ts";
import { battleContinuationFillEquals } from "./battle-reducer/battle-fill-equality.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import { SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE } from "./unit-feature-support.ts";

const FIRE_BOLT_UNIT_ID = "fire_bolt";
const CLASS_LEVELS = ELEMENTAL_AFFINITY_CLASS_LEVELS;
const TARGET_HP = 40;

/** The caster's class, Spellcasting source, scores and features. */
type SpellCaster = Pick<
  Parameters<typeof spellBattle>[0],
  | "casterClassLevels"
  | "casterSpellcastingSourceClassName"
  | "casterD20Statistics"
  | "casterUnitRefs"
>;

/** A Sorcerer 6 (Charisma 16) who chose the damage type. */
function affinityCasterOptions(damageType: DamageType): SpellCaster {
  return {
    casterClassLevels: CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(damageType)],
  };
}

/**
 * A Sorcerer 6 (Charisma 16) who chose the damage type, with Fire Bolt and
 * Acid Arrow.
 */
function affinityCaster(damageType: DamageType) {
  const unitRef = elementalAffinityUnitRef(damageType);
  return {
    unitRef,
    session: spellBattle({
      cantrips: [spellRecord(FIRE_BOLT_UNIT_ID)],
      preparedSpells: [spellRecord(acidArrowUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: CLASS_LEVELS,
      casterSpellcastingSourceClassName: "sorcerer",
      casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
      casterUnitRefs: [unitRef],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    }),
  };
}

type Session = ReturnType<typeof affinityCaster>["session"];

/** A spell attack at the target, up to its damage roll hole. */
function spellAttackDamageRoll(
  session: Session,
  input: {
    readonly spellId: string;
    readonly slotLevel?: number;
    readonly total: number;
    readonly natural: number;
  },
) {
  const act = spellAct({
    session,
    spellId: input.spellId,
    ...(input.slotLevel === undefined ? {} : { slotLevel: input.slotLevel }),
  });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    input.spellId,
    spellCasterId,
    spellTargetId,
  );
  const attackRoll = attackRollFill(
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    ),
    { total: input.total, naturalD20: input.natural },
  );
  const result = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [targetFill, attackRoll],
  });
  const hole = requireResultHole(result, "rolledDice");
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, attackRoll, damageRoll],
    });
  return { act, result, hole, resolve };
}

/** Fire Bolt hitting the target, up to its damage roll hole. */
function fireBoltDamageRoll(session: Session, natural: number) {
  return spellAttackDamageRoll(session, {
    spellId: FIRE_BOLT_UNIT_ID,
    total: 25,
    natural,
  });
}

function offeredModifiers(hole: Extract<BattleHole, { kind: "rolledDice" }>) {
  return "spellDamageRollAbilityModifiers" in hole
    ? hole.spellDamageRollAbilityModifiers
    : undefined;
}

function targetHp(result: ReturnType<typeof resolveBattleSubject>): number {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Fire Bolt to resolve, got ${result.tag}.`);
  }
  return Number(requireCombatant(result.state, spellTargetId).hp);
}

describe("battle runtime: Elemental Affinity's spell damage roll modifier", () => {
  test("admits the chosen damage type's modifier as a support profile", () => {
    expect(affinityCaster("fire").unitRef.supportProfiles).toContainEqual({
      kind: SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE,
      spellDamageRollAbilityModifier: {
        ability: "cha",
        spellFilter: { kind: "dealsDamageType", damageType: "fire" },
      },
    });
  });

  test("offers the Charisma modifier on a Fire Bolt damage roll", () => {
    const { hole } = fireBoltDamageRoll(affinityCaster("fire").session, 15);
    expect(offeredModifiers(hole)).toEqual([
      expect.objectContaining({
        groupIndex: 0,
        label: "Add CHA modifier to the fire damage roll",
        ability: "cha",
        abilityModifier: 3,
      }),
    ]);
  });

  test("adds the Charisma modifier once when the caster takes it", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      15,
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    // Fire Bolt at character level 6 is 2d10, rolled as 5 + 5, plus Charisma +3.
    expect(
      targetHp(
        resolve({
          ...damageRollFillWithGroups(hole, [[5, 5]]),
          spellDamageRollAbilityModifiers: [
            {
              procedureRef: option.procedureRef,
              groupIndex: option.groupIndex,
            },
          ],
        }),
      ),
    ).toBe(TARGET_HP - 13);
  });

  test("round-trips the offered modifiers and the chosen ones through the codecs", () => {
    const { hole } = fireBoltDamageRoll(affinityCaster("fire").session, 15);
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const fill = {
      ...damageRollFillWithGroups(hole, [[5, 5]]),
      spellDamageRollAbilityModifiers: [
        { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
      ],
    } as const;
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeUnknownSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeUnknownSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });

  test("adds nothing when the caster declines", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      15,
    );
    expect(targetHp(resolve(damageRollFillWithGroups(hole, [[5, 5]])))).toBe(
      TARGET_HP - 10,
    );
  });

  test("doesn't double the modifier on a Critical Hit", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      20,
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    // 4d10 rolled as 5s, plus Charisma +3 once.
    expect(
      targetHp(
        resolve({
          ...damageRollFillWithGroups(hole, [[5, 5, 5, 5]]),
          spellDamageRollAbilityModifiers: [
            {
              procedureRef: option.procedureRef,
              groupIndex: option.groupIndex,
            },
          ],
        }),
      ),
    ).toBe(TARGET_HP - 23);
  });

  test("offers nothing for a spell of another damage type", () => {
    const { session } = affinityCaster("cold");
    const caster = requireCombatant(session.state, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    const [cold] = spellDamageRollAbilityModifierBindings(
      caster.origin.execution,
    );
    if (cold === undefined) throw new Error("Expected the cold modifier.");
    expect(cold.modifier).toEqual({
      ability: "cha",
      spellFilter: { kind: "dealsDamageType", damageType: "cold" },
    });
    const { hole, resolve } = fireBoltDamageRoll(session, 15);
    expect(offeredModifiers(hole)).toBeUndefined();
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[5, 5]]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: cold.procedureRef, groupIndex: Index(0) },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("rejects the same modifier added twice", () => {
    const { hole, resolve } = fireBoltDamageRoll(
      affinityCaster("fire").session,
      15,
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[5, 5]]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
          { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });
});

const SECOND_TARGET_ID = combatantId("elemental-affinity-second-target");
const AREA_TARGET_HP = 50;

/**
 * A Sorcerer 6 (Charisma 16) with Fire affinity casting an area save spell at
 * two creatures, up to its damage roll hole.
 */
function areaSpellDamageRoll(input: {
  readonly caster?: SpellCaster;
  readonly spellId: string;
  readonly slotLevel: 3 | 5;
  readonly outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
  }[];
}) {
  const session = spellBattle({
    preparedSpells: [spellRecord(input.spellId)],
    spellSlots: [{ spellLevel: input.slotLevel, count: 1 }],
    ...(input.caster ?? affinityCasterOptions("fire")),
    targetHp: AREA_TARGET_HP,
    targetMaxHp: AREA_TARGET_HP,
    extraTargetIds: [SECOND_TARGET_ID],
    extraTargetHp: AREA_TARGET_HP,
    extraTargetMaxHp: AREA_TARGET_HP,
  });
  const act = spellAct({
    session,
    spellId: input.spellId,
    slotLevel: input.slotLevel,
  });
  const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
  const outcomes = input.outcomes.map((outcome) => ({
    ...outcome,
    withoutRoll: true as const,
  }));
  const saveFill: Extract<BattleFill, { kind: "savingThrowOutcome" }> =
    "areaInput" in savingThrow &&
    savingThrow.areaInput?.kind === "pointOriginSphereSaveDamageArea"
      ? {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            area: {
              kind: "pointOriginSphereSaveDamageArea",
              originAnchor: { kind: "combatant", combatantId: spellCasterId },
              affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
              objectIgnitionFacts: [],
            },
            outcomes,
          },
        }
      : savingThrowOutcomeFill(savingThrow, outcomes);
  const hole = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [saveFill],
    }),
    "rolledDice",
  );
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [saveFill, damageRoll],
    });
  return { hole, resolve };
}

function hpAfter(
  result: ReturnType<typeof resolveBattleSubject>,
  targetId: CombatantId,
): number {
  if (result.tag !== "resolved") {
    throw new Error(`Expected the spell to resolve, got ${result.tag}.`);
  }
  return Number(requireCombatant(result.state, targetId).hp);
}

describe("battle runtime: Elemental Affinity on an area save spell", () => {
  test("adds the Charisma modifier to Fireball's one roll for every creature", () => {
    const { hole, resolve } = areaSpellDamageRoll({
      spellId: fireballUnitId,
      slotLevel: 3,
      outcomes: [
        { targetId: spellTargetId, succeeded: false },
        { targetId: SECOND_TARGET_ID, succeeded: true },
      ],
    });
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({
      groupIndex: 0,
      label: "Add CHA modifier to the fire damage roll",
    });
    // 8d6 rolled as 4s is 32, plus Charisma +3: 35 on a failed save, 17 on a
    // successful one.
    const result = resolve({
      ...damageRollFillWithGroups(hole, [[4, 4, 4, 4, 4, 4, 4, 4]]),
      spellDamageRollAbilityModifiers: [
        { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
      ],
    });
    expect(hpAfter(result, spellTargetId)).toBe(AREA_TARGET_HP - 35);
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(AREA_TARGET_HP - 17);
  });

  test.each([
    // Fire 5d6 as 1s is 5 and Radiant 5d6 as 2s is 10; each roll is halved on
    // a successful save.
    { groupIndex: 0, failedDamage: 8 + 10, succeededDamage: 4 + 5 },
    { groupIndex: 1, failedDamage: 5 + 13, succeededDamage: 2 + 6 },
  ])(
    "lets the caster add the modifier to either of Flame Strike's rolls (roll $groupIndex)",
    ({ groupIndex, failedDamage, succeededDamage }) => {
      const { hole, resolve } = areaSpellDamageRoll({
        spellId: flameStrikeUnitId,
        slotLevel: 5,
        outcomes: [
          { targetId: spellTargetId, succeeded: false },
          { targetId: SECOND_TARGET_ID, succeeded: true },
        ],
      });
      const offered = offeredModifiers(hole) ?? [];
      expect(offered.map((option) => option.label)).toEqual([
        "Add CHA modifier to the fire damage roll",
        "Add CHA modifier to the radiant damage roll",
      ]);
      const option = offered[groupIndex];
      if (option === undefined) throw new Error("Expected the roll's option.");
      const result = resolve({
        ...damageRollFillWithGroups(hole, [
          [1, 1, 1, 1, 1],
          [2, 2, 2, 2, 2],
        ]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
        ],
      });
      expect(hpAfter(result, spellTargetId)).toBe(
        AREA_TARGET_HP - failedDamage,
      );
      expect(hpAfter(result, SECOND_TARGET_ID)).toBe(
        AREA_TARGET_HP - succeededDamage,
      );
    },
  );

  test("rejects the modifier added to both of Flame Strike's rolls", () => {
    const { hole, resolve } = areaSpellDamageRoll({
      spellId: flameStrikeUnitId,
      slotLevel: 5,
      outcomes: [{ targetId: spellTargetId, succeeded: false }],
    });
    const [fire, radiant] = offeredModifiers(hole) ?? [];
    if (fire === undefined || radiant === undefined) {
      throw new Error("Expected both rolls' options.");
    }
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [
          [1, 1, 1, 1, 1],
          [2, 2, 2, 2, 2],
        ]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: fire.procedureRef, groupIndex: fire.groupIndex },
          {
            procedureRef: radiant.procedureRef,
            groupIndex: radiant.groupIndex,
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });

  test("rejects a roll the spell doesn't have", () => {
    const { hole, resolve } = areaSpellDamageRoll({
      spellId: fireballUnitId,
      slotLevel: 3,
      outcomes: [{ targetId: spellTargetId, succeeded: false }],
    });
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[4, 4, 4, 4, 4, 4, 4, 4]]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef, groupIndex: Index(1) },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });
});

describe("battle runtime: Elemental Affinity's modifier beyond the cast hit", () => {
  test("halves the modifier with the roll when Acid Arrow misses", () => {
    const { hole, resolve } = spellAttackDamageRoll(
      affinityCaster("acid").session,
      { spellId: acidArrowUnitId, slotLevel: 2, total: 1, natural: 1 },
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    // 4d4 rolled as 4s is 16, plus Charisma +3, halved on the miss: 9.
    expect(
      targetHp(
        resolve({
          ...damageRollFillWithGroups(hole, [[4, 4, 4, 4]]),
          spellDamageRollAbilityModifiers: [
            {
              procedureRef: option.procedureRef,
              groupIndex: option.groupIndex,
            },
          ],
        }),
      ),
    ).toBe(TARGET_HP - 9);
  });

  test("offers and adds the modifier when a readied Fire Bolt is released", () => {
    const { session } = affinityCaster("fire");
    const fireBolt = spellAct({ session, spellId: FIRE_BOLT_UNIT_ID });
    const readied = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          ...fireBolt.subject,
          mode: { tag: "ready", trigger: "attackHit" },
        },
        fills: [],
      }),
    ).state;
    const targetTurn = requireResolved(
      endTurn({ state: readied, actorId: spellCasterId }),
    ).state;
    const release: BattleSubject = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "releaseReadiedSpell",
      readiedSpellCasterId: spellCasterId,
      procedureRef: fireBolt.subject.procedureRef,
    };
    const targetFill = spellTargetFill(
      requireResultHole(
        resolveBattleSubject({
          state: targetTurn,
          subject: release,
          fills: [],
        }),
        "targetChoice",
      ),
      FIRE_BOLT_UNIT_ID,
      spellCasterId,
      spellTargetId,
    );
    const attackRoll = attackRollFill(
      requireResultHole(
        resolveBattleSubject({
          state: targetTurn,
          subject: release,
          fills: [targetFill],
        }),
        "attackRoll",
      ),
      { total: 25, naturalD20: 15 },
    );
    const resolveRelease = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: targetTurn,
        subject: release,
        fills: [targetFill, attackRoll, ...fills],
      });
    const hole = requireResultHole(resolveRelease([]), "rolledDice");
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const damageRoll = damageRollFillWithGroups(hole, [[5, 5]]);
    expect(
      targetHp(
        resolveRelease([
          {
            ...damageRoll,
            spellDamageRollAbilityModifiers: [
              {
                procedureRef: option.procedureRef,
                groupIndex: option.groupIndex,
              },
            ],
          },
        ]),
      ),
    ).toBe(TARGET_HP - 13);
    // The release offers no Empowered Spell reroll, so it rejects one.
    expect(
      resolveRelease([
        {
          ...damageRoll,
          spellDamageReroll: {
            kind: "reroll",
            effectKind: "damage_dice_reroll",
            dice: [
              { original: DieRollResult(5), replacement: DieRollResult(9) },
            ],
          },
        },
      ]),
    ).toMatchObject({ tag: "invalid" });
  });

  test("records a readied Acid Arrow's use for the turn it is released on", () => {
    const { session } = affinityCaster("acid");
    const acidArrow = spellAct({
      session,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    });
    const readied = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          ...acidArrow.subject,
          mode: { tag: "ready", trigger: "attackHit" },
        },
        fills: [],
      }),
    ).state;
    const targetTurn = requireResolved(
      endTurn({ state: readied, actorId: spellCasterId }),
    ).state;
    const release: BattleSubject = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "releaseReadiedSpell",
      readiedSpellCasterId: spellCasterId,
      procedureRef: acidArrow.subject.procedureRef,
    };
    const targetFill = spellTargetFill(
      requireResultHole(
        resolveBattleSubject({
          state: targetTurn,
          subject: release,
          fills: [],
        }),
        "targetChoice",
      ),
      acidArrowUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attackRoll = attackRollFill(
      requireResultHole(
        resolveBattleSubject({
          state: targetTurn,
          subject: release,
          fills: [targetFill],
        }),
        "attackRoll",
      ),
      { total: 25, naturalD20: 15 },
    );
    const hole = requireResultHole(
      resolveBattleSubject({
        state: targetTurn,
        subject: release,
        fills: [targetFill, attackRoll],
      }),
      "rolledDice",
    );
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const released = requireResolved(
      resolveBattleSubject({
        state: targetTurn,
        subject: release,
        fills: [
          targetFill,
          attackRoll,
          withChosenModifier(
            damageRollFillWithGroups(hole, [[1, 1, 1, 1]]),
            option,
          ),
        ],
      }),
    ).state;
    const releasedOn = { actorId: spellTargetId, round: Round(1) };
    const caster = requireCombatant(released, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    expect(caster.origin.spellDamageRollAbilityModifierUses).toEqual([
      {
        featureProcedureRef: option.procedureRef,
        casting: {
          spellProcedureRef: acidArrow.subject.procedureRef,
          castOn: releasedOn,
        },
      },
    ]);
    // The lasting effect names the same turn, so the roll at the end of the
    // target's next turn offers none.
    const casterTurn = requireResolved(
      endTurn({ state: released, actorId: spellTargetId }),
    ).state;
    const nextTargetTurn = requireResolved(
      endTurn({ state: casterTurn, actorId: spellCasterId }),
    ).state;
    const laterHole = requireResultHole(
      endTurn({ state: nextTargetTurn, actorId: spellTargetId }),
      "rolledDice",
    );
    expect(offeredModifiers(laterHole)).toBeUndefined();
  });

  test("keeps the offered modifiers but not their labels on the mechanical frontier", () => {
    const { result } = fireBoltDamageRoll(affinityCaster("fire").session, 15);
    if (result.tag !== "needsHoles") throw new Error("Expected a damage hole.");
    const frontier = battleMechanicalFrontier({
      result: result.frontier,
      acceptedFills: [],
    });
    if (
      Result.isFailure(frontier) ||
      frontier.success.kind !== "ordinaryHoles"
    ) {
      throw new Error("Expected an ordinary mechanical frontier.");
    }
    const [hole] = frontier.success.holes;
    const [option] =
      hole !== undefined && "spellDamageRollAbilityModifiers" in hole
        ? (hole.spellDamageRollAbilityModifiers ?? [])
        : [];
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    expect(option).not.toHaveProperty("label");
  });

  test("compares chosen modifiers as a multiset of rolls", () => {
    const { hole } = fireBoltDamageRoll(affinityCaster("fire").session, 15);
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const damageRoll = damageRollFillWithGroups(hole, [[5, 5]]);
    const chosen = { procedureRef: option.procedureRef, groupIndex: Index(0) };
    const withChoice = {
      ...damageRoll,
      spellDamageRollAbilityModifiers: [chosen],
    } as const;
    expect(battleContinuationFillEquals(withChoice, withChoice)).toBe(true);
    expect(battleContinuationFillEquals(withChoice, damageRoll)).toBe(false);
    expect(
      battleContinuationFillEquals(withChoice, {
        ...damageRoll,
        spellDamageRollAbilityModifiers: [{ ...chosen, groupIndex: Index(1) }],
      }),
    ).toBe(false);
  });
});

const RAY_ROLLS = [
  [3, 4],
  [2, 3],
  [1, 1],
] as const;

type SpellAttackOutcome = "hit" | "miss" | "critical";

type ScorchingRayShot = {
  readonly targetId: CombatantId;
  readonly attack: SpellAttackOutcome;
};

const THREE_HITS_AT_TARGET: readonly ScorchingRayShot[] = [0, 1, 2].map(() => ({
  targetId: spellTargetId,
  attack: "hit",
}));

const SPELL_ATTACK_ROLLS = {
  hit: { total: 25, naturalD20: 15 },
  miss: { total: 5, naturalD20: 5 },
  critical: { total: 25, naturalD20: 20 },
} as const satisfies Record<
  SpellAttackOutcome,
  { readonly total: number; readonly naturalD20: number }
>;

/**
 * A Fire affinity Sorcerer 6 casting Scorching Ray's three rays (all hitting
 * the target unless `rays` says otherwise); `takeOn` names the ray whose
 * damage roll gets the Charisma modifier. A Critical Hit rolls the ray's
 * dice and then two 1s. Returns each ray's offered modifiers (none for a
 * miss, which has no damage roll) and the result.
 */
function scorchingRay(
  takeOn: number | null,
  rays: readonly ScorchingRayShot[] = THREE_HITS_AT_TARGET,
  caster: SpellCaster = affinityCasterOptions("fire"),
) {
  const session = spellBattle({
    preparedSpells: [spellRecord(scorchingRayUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    ...caster,
    targetHp: AREA_TARGET_HP,
    targetMaxHp: AREA_TARGET_HP,
    extraTargetIds: [SECOND_TARGET_ID],
    extraTargetHp: AREA_TARGET_HP,
    extraTargetMaxHp: AREA_TARGET_HP,
  });
  const act = spellAct({ session, spellId: scorchingRayUnitId, slotLevel: 2 });
  const fills: BattleFill[] = act.initialHoles
    .filter(
      (hole): hole is Extract<BattleHole, { kind: "targetChoice" }> =>
        hole.kind === "targetChoice",
    )
    .map((hole, ray) =>
      spellTargetFill(
        hole,
        scorchingRayUnitId,
        spellCasterId,
        rays[ray]?.targetId ?? spellTargetId,
      ),
    );
  const resolveFills = (rayFills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: rayFills,
    });
  const resolve = () => resolveFills(fills);
  const offeredPerRay: ReturnType<typeof offeredModifiers>[] = [];
  for (const [ray, rolls] of RAY_ROLLS.entries()) {
    const attack = rays[ray]?.attack ?? "hit";
    fills.push(
      attackRollFill(
        requireResultHole(resolve(), "attackRoll"),
        SPELL_ATTACK_ROLLS[attack],
      ),
    );
    if (attack === "miss") {
      offeredPerRay.push(undefined);
      continue;
    }
    const hole = requireResultHole(resolve(), "rolledDice");
    const offered = offeredModifiers(hole);
    offeredPerRay.push(offered);
    const [option] = offered ?? [];
    const roll = damageRollFillWithGroups(hole, [
      attack === "critical" ? [...rolls, 1, 1] : [...rolls],
    ]);
    fills.push(
      ray === takeOn && option !== undefined
        ? {
            ...roll,
            spellDamageRollAbilityModifiers: [
              {
                procedureRef: option.procedureRef,
                groupIndex: option.groupIndex,
              },
            ],
          }
        : roll,
    );
  }
  return { offeredPerRay, fills, resolve, resolveFills };
}

describe("battle runtime: Elemental Affinity on Scorching Ray", () => {
  test("adds the Charisma modifier to one ray's damage roll and offers no other", () => {
    const { offeredPerRay, resolve } = scorchingRay(0);
    expect(offeredPerRay.map((offered) => offered?.length ?? 0)).toEqual([
      1, 0, 0,
    ]);
    // Rays of 7, 5 and 2 Fire damage, plus Charisma +3 once.
    expect(hpAfter(resolve(), spellTargetId)).toBe(AREA_TARGET_HP - 17);
  });

  test("lets the caster wait for a later ray", () => {
    const { offeredPerRay, resolve } = scorchingRay(1);
    expect(offeredPerRay.map((offered) => offered?.length ?? 0)).toEqual([
      1, 1, 0,
    ]);
    expect(hpAfter(resolve(), spellTargetId)).toBe(AREA_TARGET_HP - 17);
  });

  test("offers it on a later ray after an earlier ray misses", () => {
    const { offeredPerRay, resolve } = scorchingRay(1, [
      { targetId: spellTargetId, attack: "miss" },
      { targetId: spellTargetId, attack: "hit" },
      { targetId: spellTargetId, attack: "hit" },
    ]);
    expect(offeredPerRay.map((offered) => offered?.length ?? 0)).toEqual([
      0, 1, 0,
    ]);
    // Rays of 5 + 3 and 2 Fire damage.
    expect(hpAfter(resolve(), spellTargetId)).toBe(AREA_TARGET_HP - 10);
  });

  test("doesn't double the modifier on a Critical Hit ray", () => {
    const { resolve } = scorchingRay(0, [
      { targetId: spellTargetId, attack: "critical" },
      { targetId: spellTargetId, attack: "hit" },
      { targetId: spellTargetId, attack: "hit" },
    ]);
    // Rays of 9 + 3, 5 and 2 Fire damage.
    expect(hpAfter(resolve(), spellTargetId)).toBe(AREA_TARGET_HP - 19);
  });

  test("offers it once across rays at different creatures", () => {
    const { offeredPerRay, resolve } = scorchingRay(0, [
      { targetId: spellTargetId, attack: "hit" },
      { targetId: SECOND_TARGET_ID, attack: "hit" },
      { targetId: SECOND_TARGET_ID, attack: "hit" },
    ]);
    expect(offeredPerRay.map((offered) => offered?.length ?? 0)).toEqual([
      1, 0, 0,
    ]);
    const result = resolve();
    expect(hpAfter(result, spellTargetId)).toBe(AREA_TARGET_HP - 10);
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(AREA_TARGET_HP - 7);
  });

  test("rejects the modifier on a second ray", () => {
    const { offeredPerRay, fills, resolveFills } = scorchingRay(0);
    const [option] = offeredPerRay[0] ?? [];
    const lastRoll = fills.at(-1);
    if (option === undefined || lastRoll?.kind !== "rolledDice") {
      throw new Error("Expected the first ray's option and a last ray roll.");
    }
    expect(
      resolveFills([
        ...fills.slice(0, -1),
        {
          ...lastRoll,
          spellDamageRollAbilityModifiers: [
            {
              procedureRef: option.procedureRef,
              groupIndex: option.groupIndex,
            },
          ],
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });
});

/**
 * A Fire affinity Sorcerer 6 casting Shatter made Fire by Transmuted Spell,
 * with only an object (20 HP) in the area and 3d8 rolled as 5, 5 and 4.
 */
function transmutedFireShatterAtObject(takeModifier: boolean) {
  const session = spellBattle({
    preparedSpells: [spellRecord(shatterUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef("fire")],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(6),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [
        {
          effectKind: TRANSMUTED_METAMAGIC_EFFECT_KIND,
          stackingMode: "one_per_spell",
          sorceryPointCost: resourceCount(1),
        },
      ],
    },
  });
  const act = spellAct({ session, spellId: shatterUnitId, slotLevel: 2 });
  const subject: BattleSubject = {
    ...act.subject,
    metamagic: [
      {
        effectKind: TRANSMUTED_METAMAGIC_EFFECT_KIND,
        targetDamageType: "fire",
      },
    ],
  };
  const objectId = battleObjectId("elemental-affinity-shatter-vase");
  const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
  const saveFill: BattleFill = {
    kind: "savingThrowOutcome",
    holeId: savingThrow.holeId,
    value: {
      area: {
        kind: "pointOriginSphereObjectDamageArea",
        originAnchor: { kind: "combatant", combatantId: spellCasterId },
        affectedTargetIds: [],
        nonmagicalUnattendedObjectDamageFacts: [
          { objectId, disposition: { kind: "hitPoints", hitPoints: Hp(20) } },
        ],
      },
      outcomes: [],
    },
  };
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject, fills });
  const hole = requireResultHole(resolve([saveFill]), "rolledDice");
  const [option] = offeredModifiers(hole) ?? [];
  const roll = damageRollFillWithGroups(hole, [[5, 5, 4]]);
  return {
    objectId,
    option,
    result: resolve([
      saveFill,
      takeModifier && option !== undefined
        ? {
            ...roll,
            spellDamageRollAbilityModifiers: [
              {
                procedureRef: option.procedureRef,
                groupIndex: option.groupIndex,
              },
            ],
          }
        : roll,
    ]),
  };
}

describe("battle runtime: Elemental Affinity on an area spell's object damage", () => {
  test("adds the modifier to the Fire damage an object in the area takes", () => {
    const { objectId, option, result } = transmutedFireShatterAtObject(true);
    expect(option?.label).toBe("Add CHA modifier to the fire damage roll");
    expect(result).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          objectId,
          components: [{ damageType: "fire", rolledDamage: 17 }],
          nextHitPoints: 3,
        },
      ],
    });
  });

  test("deals the dice alone when the caster declines it", () => {
    const { objectId, result } = transmutedFireShatterAtObject(false);
    expect(result).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          objectId,
          components: [{ damageType: "fire", rolledDamage: 14 }],
          nextHitPoints: 6,
        },
      ],
    });
  });
});

type IceKnifeChoice = "attack" | "burst" | "both" | "none";

/**
 * A Cold affinity Sorcerer 6 casting Ice Knife at the target: the shard's
 * attack (`attack`, a hit by default) rolls 1d10 as 5 Piercing (a Critical
 * Hit adds a 1), each of `burstFailures` fails the burst save (2d6 rolled as
 * 3s, Cold), and the caster adds the Charisma modifier to the chosen roll.
 */
function iceKnife(
  choice: IceKnifeChoice,
  scene: {
    readonly attack?: SpellAttackOutcome;
    readonly burstFailures?: readonly CombatantId[];
    readonly caster?: SpellCaster;
  } = {},
) {
  const attack = scene.attack ?? "hit";
  const burstFailures = scene.burstFailures ?? [spellTargetId];
  const session = spellBattle({
    preparedSpells: [spellRecord(iceKnifeUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    ...(scene.caster ?? affinityCasterOptions("cold")),
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds: [SECOND_TARGET_ID],
    extraTargetHp: TARGET_HP,
    extraTargetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: iceKnifeUnitId, slotLevel: 1 });
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const fills: BattleFill[] = [
    spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      iceKnifeUnitId,
      spellCasterId,
      spellTargetId,
    ),
  ];
  fills.push(
    attackRollFill(
      requireResultHole(resolve(fills), "attackRoll"),
      SPELL_ATTACK_ROLLS[attack],
    ),
  );
  const attackOptions =
    attack === "miss"
      ? undefined
      : pushIceKnifeAttackDamage(
          fills,
          requireResultHole(resolve(fills), "rolledDice"),
          attack === "critical" ? [5, 1] : [5],
          choice === "attack" || choice === "both",
        );
  const burstSave = requireResultHole(resolve(fills), "savingThrowOutcome");
  fills.push({
    kind: "savingThrowOutcome",
    holeId: burstSave.holeId,
    value: {
      area: {
        originAnchorId: spellTargetId,
        affectedTargetIds: burstFailures,
      },
      outcomes: burstFailures.map((targetId) => ({
        targetId,
        succeeded: false,
        withoutRoll: true,
      })),
    },
  });
  const burstDamage = requireResultHole(resolve(fills), "rolledDice");
  const burstOptions = offeredModifiers(burstDamage);
  const [attackOption] = attackOptions ?? [];
  // "both" adds the attack roll's modifier to the burst roll as well.
  const burstChosen =
    choice === "both"
      ? attackOption
      : choice === "burst"
        ? burstOptions?.[0]
        : undefined;
  return {
    attackOptions,
    burstOptions,
    result: resolve([
      ...fills,
      withChosenModifier(
        damageRollFillWithGroups(burstDamage, [[3, 3]]),
        burstChosen,
      ),
    ]),
  };
}

/** A damage roll fill with the caster's chosen modifier, if any. */
function withChosenModifier(
  roll: Extract<BattleFill, { kind: "rolledDice" }>,
  option: BattleSpellDamageRollAbilityModifierOption | undefined,
): Extract<BattleFill, { kind: "rolledDice" }> {
  return option === undefined
    ? roll
    : {
        ...roll,
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
        ],
      };
}

/** Fills Ice Knife's attack damage roll and returns the modifiers it offered. */
function pushIceKnifeAttackDamage(
  fills: BattleFill[],
  hole: Extract<BattleHole, { kind: "rolledDice" }>,
  dice: readonly number[],
  take: boolean,
): ReturnType<typeof offeredModifiers> {
  const options = offeredModifiers(hole);
  fills.push(
    withChosenModifier(
      damageRollFillWithGroups(hole, [[...dice]]),
      take ? options?.[0] : undefined,
    ),
  );
  return options;
}

describe("battle runtime: Elemental Affinity on Ice Knife", () => {
  test("offers the Cold modifier on the Piercing attack roll and adds it there", () => {
    const { attackOptions, burstOptions, result } = iceKnife("attack");
    expect(attackOptions?.map((option) => option.label)).toEqual([
      "Add CHA modifier to the piercing damage roll",
    ]);
    expect(burstOptions).toBeUndefined();
    // 5 + 3 Piercing and 6 Cold.
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 14);
  });

  test("lets the caster add it to the Cold burst roll instead", () => {
    const { burstOptions, result } = iceKnife("burst");
    expect(burstOptions?.map((option) => option.label)).toEqual([
      "Add CHA modifier to the cold damage roll",
    ]);
    // 5 Piercing and 6 + 3 Cold.
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 14);
  });

  test("adds nothing when the caster declines both rolls", () => {
    expect(hpAfter(iceKnife("none").result, spellTargetId)).toBe(
      TARGET_HP - 11,
    );
  });

  test("rejects the modifier on both rolls", () => {
    expect(iceKnife("both").result).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("offers it on the burst roll when the shard misses", () => {
    const { attackOptions, burstOptions, result } = iceKnife("burst", {
      attack: "miss",
    });
    expect(attackOptions).toBeUndefined();
    expect(burstOptions?.map((option) => option.label)).toEqual([
      "Add CHA modifier to the cold damage roll",
    ]);
    // 6 + 3 Cold.
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 9);
  });

  test("doesn't double it on a Critical Hit", () => {
    const { result } = iceKnife("attack", { attack: "critical" });
    // 5 + 1 + 3 Piercing and 6 Cold.
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 15);
  });

  test("adds the burst roll's modifier for each creature that fails the save", () => {
    const { result } = iceKnife("burst", {
      burstFailures: [spellTargetId, SECOND_TARGET_ID],
    });
    // The target: 5 Piercing and 6 + 3 Cold; the other creature: 6 + 3 Cold.
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 14);
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(TARGET_HP - 9);
  });
});

/**
 * A Fire affinity Sorcerer 6 casting Chromatic Orb (`damageType`, Fire by
 * default) at the target. The first orb's attack is `attack` (a hit by
 * default) and its dice are rolled as `firstRoll`.
 */
function chromaticOrb(input: {
  readonly firstRoll: readonly number[];
  readonly takeOnFirst: boolean;
  readonly rebuke?: true;
  readonly damageType?: DamageType;
  readonly attack?: SpellAttackOutcome;
  readonly caster?: SpellCaster;
}) {
  const session = spellBattle({
    preparedSpells: [spellRecord(chromaticOrbUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    ...(input.caster ?? affinityCasterOptions("fire")),
    ...(input.rebuke
      ? { targetPreparedSpells: [spellRecord("hellish_rebuke")] }
      : {}),
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds: [SECOND_TARGET_ID],
    extraTargetHp: TARGET_HP,
    extraTargetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: chromaticOrbUnitId, slotLevel: 1 });
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const fills: BattleFill[] = [
    damageTypeChoiceFill(
      requireHole(act.initialHoles, "damageTypeChoice"),
      input.damageType ?? "fire",
    ),
  ];
  const hole = requireResultHole(resolve(fills), "targetChoice");
  const target = spellTargetFill(
    hole,
    chromaticOrbUnitId,
    spellCasterId,
    spellTargetId,
  );
  fills.push(
    input.rebuke
      ? {
          ...target,
          spatialFacts: [
            ...(target.spatialFacts ?? []),
            ...damageSourceFactsAsAsked(hole, {
              nearSourceId: spellCasterId,
              reactorIds: [spellTargetId],
              reactorSeesSource: true,
            }),
          ],
        }
      : target,
  );
  fills.push(
    attackRollFill(
      requireResultHole(resolve(fills), "attackRoll"),
      SPELL_ATTACK_ROLLS[input.attack ?? "hit"],
    ),
  );
  const firstDamage = requireResultHole(resolve(fills), "rolledDice");
  const firstOptions = offeredModifiers(firstDamage);
  const [firstOption] = firstOptions ?? [];
  fills.push(
    withChosenModifier(
      damageRollFillWithGroups(firstDamage, [[...input.firstRoll]]),
      input.takeOnFirst ? firstOption : undefined,
    ),
  );
  return {
    session,
    subject: act.subject,
    firstOptions,
    firstOption,
    afterFirst: resolve(fills),
    fills,
    resolve,
  };
}

/**
 * The orb's leap to the second creature after a first roll with a duplicate:
 * the leap hits, its 3d8 is rolled as 1, 2, 3, and `resolveLeap` adds the
 * given modifiers to that roll.
 */
function chromaticOrbLeap(orb: ReturnType<typeof chromaticOrb>) {
  const fills = [...orb.fills];
  const leapTarget = requireResultHole(orb.afterFirst, "targetChoice");
  const leapTargetFill = spellTargetFill(
    leapTarget,
    chromaticOrbUnitId,
    spellCasterId,
    SECOND_TARGET_ID,
  );
  fills.push({
    ...leapTargetFill,
    spatialFacts: [
      ...(leapTargetFill.spatialFacts ?? []),
      {
        kind: "spellLeapTargetWithinRange",
        previousTargetId: spellTargetId,
        targetId: SECOND_TARGET_ID,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(leapTarget),
        rangeFeet: movementFeet(30),
      },
    ],
  });
  fills.push(
    attackRollFill(requireResultHole(orb.resolve(fills), "attackRoll"), {
      total: 25,
      naturalD20: 15,
    }),
  );
  const leapDamage = requireResultHole(orb.resolve(fills), "rolledDice");
  const leapRoll = damageRollFillWithGroups(leapDamage, [[1, 2, 3]]);
  return {
    leapOptions: offeredModifiers(leapDamage),
    resolveLeap: (
      option: BattleSpellDamageRollAbilityModifierOption | undefined,
    ) => orb.resolve([...fills, withChosenModifier(leapRoll, option)]),
  };
}

describe("battle runtime: Elemental Affinity on Chromatic Orb", () => {
  test("offers the modifier on the Fire orb's damage roll and adds it", () => {
    const { firstOptions, afterFirst } = chromaticOrb({
      firstRoll: [1, 2, 3],
      takeOnFirst: true,
    });
    expect(firstOptions?.map((option) => option.label)).toEqual([
      "Add CHA modifier to the fire damage roll",
    ]);
    // 6 + 3 Fire.
    expect(hpAfter(afterFirst, spellTargetId)).toBe(TARGET_HP - 9);
  });

  test("offers nothing on an orb of another damage type", () => {
    const { firstOptions, afterFirst } = chromaticOrb({
      firstRoll: [1, 2, 3],
      takeOnFirst: true,
      damageType: "cold",
    });
    expect(firstOptions).toBeUndefined();
    expect(hpAfter(afterFirst, spellTargetId)).toBe(TARGET_HP - 6);
  });

  test("doesn't double it on a Critical Hit", () => {
    const { afterFirst } = chromaticOrb({
      firstRoll: [1, 2, 3, 4, 5, 6],
      takeOnFirst: true,
      attack: "critical",
    });
    // 21 + 3 Fire.
    expect(hpAfter(afterFirst, spellTargetId)).toBe(TARGET_HP - 24);
  });

  test("a saved damage Reaction keeps the first orb's Elemental Affinity", () => {
    const { session, subject, fills } = chromaticOrb({
      firstRoll: [4, 4, 1],
      takeOnFirst: true,
      rebuke: true,
    });
    const pending = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills },
    });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected the damage Reaction.");
    expect(pending.resolution.envelope.frontier.kind).toBe("interruptDecision");
    const restored = reopenedCast({
      session: pending.resolution.session,
      transaction: pending.transaction,
    });
    expect(restored.session.state.combatants.get(spellTargetId)?.hp).toBe(
      TARGET_HP - 12,
    );
  });

  test("doesn't offer it on a leap once the first orb's roll took it", () => {
    const leap = chromaticOrbLeap(
      chromaticOrb({ firstRoll: [4, 4, 1], takeOnFirst: true }),
    );
    expect(leap.leapOptions).toBeUndefined();
    const result = leap.resolveLeap(undefined);
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 12);
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(TARGET_HP - 6);
  });

  test("rejects the modifier the first orb took on the leap's roll", () => {
    const orb = chromaticOrb({ firstRoll: [4, 4, 1], takeOnFirst: true });
    expect(chromaticOrbLeap(orb).resolveLeap(orb.firstOption)).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("offers it on the leap when the first orb's roll declined it", () => {
    const leap = chromaticOrbLeap(
      chromaticOrb({ firstRoll: [4, 4, 1], takeOnFirst: false }),
    );
    const [leapOption] = leap.leapOptions ?? [];
    expect(leapOption).toBeDefined();
    const result = leap.resolveLeap(leapOption);
    expect(hpAfter(result, spellTargetId)).toBe(TARGET_HP - 9);
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(TARGET_HP - 9);
  });
});

/**
 * A Wizard 10 Evoker (Intelligence 18) with Empowered Evocation, casting
 * through the Wizard's Spellcasting feature, or as a Wizard 10 / Sorcerer 6
 * through the Sorcerer's.
 */
function evokerCaster(
  sourceClassName: "wizard" | "sorcerer" = "wizard",
): SpellCaster {
  return {
    casterClassLevels:
      sourceClassName === "wizard"
        ? WIZARD_CLASS_LEVELS
        : [...WIZARD_CLASS_LEVELS, { className: "sorcerer", level: 6 }],
    casterSpellcastingSourceClassName: sourceClassName,
    casterD20Statistics: testCharacterD20Statistics({ int: 18 }),
    casterUnitRefs: [empoweredEvocationUnitRef()],
  };
}

describe("battle runtime: Empowered Evocation's spell damage roll modifier", () => {
  test("admits the Wizard Evocation modifier as a support profile", () => {
    expect(empoweredEvocationUnitRef().supportProfiles).toContainEqual({
      kind: SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE,
      spellDamageRollAbilityModifier: {
        ability: "int",
        spellFilter: {
          kind: "classSpellSchool",
          className: "wizard",
          school: "evocation",
        },
      },
    });
  });

  test("adds the Intelligence modifier to a Wizard's Fireball for every creature", () => {
    const { hole, resolve } = areaSpellDamageRoll({
      caster: evokerCaster(),
      spellId: fireballUnitId,
      slotLevel: 3,
      outcomes: [
        { targetId: spellTargetId, succeeded: false },
        { targetId: SECOND_TARGET_ID, succeeded: true },
      ],
    });
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({
      groupIndex: 0,
      ability: "int",
      abilityModifier: 4,
      label: "Add INT modifier to the fire damage roll",
    });
    const result = resolve(
      withChosenModifier(
        damageRollFillWithGroups(hole, [[4, 4, 4, 4, 4, 4, 4, 4]]),
        option,
      ),
    );
    // 8d6 rolled as 4s is 32, plus Intelligence +4: 36, halved to 18.
    expect(hpAfter(result, spellTargetId)).toBe(AREA_TARGET_HP - 36);
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(AREA_TARGET_HP - 18);
  });

  test("offers nothing on a Fireball cast through another class's Spellcasting", () => {
    const [wizardOption] =
      offeredModifiers(
        areaSpellDamageRoll({
          caster: evokerCaster(),
          spellId: fireballUnitId,
          slotLevel: 3,
          outcomes: [{ targetId: spellTargetId, succeeded: false }],
        }).hole,
      ) ?? [];
    if (wizardOption === undefined) throw new Error("Expected the modifier.");
    const { hole, resolve } = areaSpellDamageRoll({
      caster: evokerCaster("sorcerer"),
      spellId: fireballUnitId,
      slotLevel: 3,
      outcomes: [{ targetId: spellTargetId, succeeded: false }],
    });
    expect(offeredModifiers(hole)).toBeUndefined();
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[4, 4, 4, 4, 4, 4, 4, 4]]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: wizardOption.procedureRef, groupIndex: Index(0) },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("offers nothing on either roll of a Wizard's Ice Knife, a Conjuration spell", () => {
    const { attackOptions, burstOptions } = iceKnife("none", {
      caster: evokerCaster(),
    });
    expect(attackOptions).toBeUndefined();
    expect(burstOptions).toBeUndefined();
  });

  test("adds the Intelligence modifier to a Wizard's Fire Bolt", () => {
    const { hole, resolve } = evokerFireBoltDamageRoll("wizardCantrip");
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({ ability: "int", abilityModifier: 4 });
    // 2d10 rolled as 5 + 5, plus Intelligence +4.
    expect(
      targetHp(
        resolve(
          withChosenModifier(damageRollFillWithGroups(hole, [[5, 5]]), option),
        ),
      ),
    ).toBe(TARGET_HP - 14);
  });

  test("offers nothing on a Fire Bolt cast through a feat's spell access", () => {
    const { hole } = evokerFireBoltDamageRoll("featCantrip");
    expect(offeredModifiers(hole)).toBeUndefined();
  });

  test("offers the Intelligence modifier on one Scorching Ray ray", () => {
    const { offeredPerRay } = scorchingRay(
      0,
      THREE_HITS_AT_TARGET,
      evokerCaster(),
    );
    expect(offeredPerRay[0]).toEqual([
      expect.objectContaining({ ability: "int", abilityModifier: 4 }),
    ]);
    expect(offeredPerRay.slice(1)).toEqual([undefined, undefined]);
  });

  test("offers the Intelligence modifier on Chromatic Orb's first orb", () => {
    const { firstOptions } = chromaticOrb({
      firstRoll: [1, 2, 3],
      takeOnFirst: false,
      caster: evokerCaster(),
    });
    expect(firstOptions).toEqual([
      expect.objectContaining({ ability: "int", abilityModifier: 4 }),
    ]);
  });
});

/**
 * Fire Bolt from a Fire-affinity Sorcerer hitting a 20 HP object that doesn't
 * burn, up to its damage roll hole.
 */
function fireBoltAtObject() {
  const { session } = affinityCaster("fire");
  const act = spellAct({ session, spellId: FIRE_BOLT_UNIT_ID });
  const objectTarget = requireHole(act.initialHoles, "objectTargetChoice");
  const objectId = battleObjectId("elemental-affinity-fire-bolt-crate");
  const sourceProcedureRef =
    battleProcedureExecutionRefForSpellHoleForTest(objectTarget);
  const target = objectTargetFill({
    hole: objectTarget,
    objectId,
    casterId: spellCasterId,
    rangeFeet: movementFeet(120),
    distanceFeet: movementFeet(30),
    spatialFacts: [
      {
        kind: "spellObjectTarget",
        casterId: spellCasterId,
        objectId,
        sourceProcedureRef,
        rangeFeet: movementFeet(120),
        distanceFeet: movementFeet(30),
        armorClass: armorClass(13),
        damageDisposition: { kind: "hitPoints", hitPoints: Hp(20) },
      },
      {
        kind: "spellObjectIgnition",
        casterId: spellCasterId,
        objectId,
        sourceProcedureRef,
        disposition: { kind: "notFlammable" },
      },
    ],
  });
  const attackRoll = attackRollFill(
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [target],
      }),
      "attackRoll",
    ),
    { total: 25, naturalD20: 15 },
  );
  const hole = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, attackRoll],
    }),
    "rolledDice",
  );
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, attackRoll, damageRoll],
    });
  return { objectId, hole, resolve };
}

describe("battle runtime: spell damage roll modifiers against an object", () => {
  test("adds the Charisma modifier to Fire Bolt's damage roll against an object", () => {
    const { objectId, hole, resolve } = fireBoltAtObject();
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    // 2d10 rolled as 5 + 5, plus Charisma +3.
    expect(
      resolve(
        withChosenModifier(damageRollFillWithGroups(hole, [[5, 5]]), option),
      ),
    ).toMatchObject({
      tag: "resolved",
      objectDamages: [
        expect.objectContaining({
          objectId,
          components: [{ damageType: "fire", rolledDamage: 13 }],
        }),
      ],
    });
  });

  test("rejects the same modifier twice on the object's damage roll", () => {
    const { hole, resolve } = fireBoltAtObject();
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const chosen = {
      procedureRef: option.procedureRef,
      groupIndex: option.groupIndex,
    };
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[5, 5]]),
        spellDamageRollAbilityModifiers: [chosen, chosen],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });

  test("rejects an Empowered Spell reroll on the object's damage roll", () => {
    const { hole, resolve } = fireBoltAtObject();
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[5, 5]]),
        spellDamageReroll: {
          kind: "reroll",
          effectKind: "damage_dice_reroll",
          dice: [{ original: DieRollResult(5), replacement: DieRollResult(9) }],
        },
      }),
    ).toMatchObject({
      tag: "invalid",
      message: EMPOWERED_SPELL_REROLL_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
    });
  });
});

/**
 * A Wizard 10 Evoker's Magic Missile with two darts at the target and one at
 * the second target, up to its damage roll hole.
 */
function magicMissileDamageRoll() {
  const session = spellBattle({
    preparedSpells: [spellRecord(magicMissileUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    ...evokerCaster(),
    targetHp: AREA_TARGET_HP,
    targetMaxHp: AREA_TARGET_HP,
    extraTargetIds: [SECOND_TARGET_ID],
    extraTargetHp: AREA_TARGET_HP,
    extraTargetMaxHp: AREA_TARGET_HP,
  });
  const act = spellAct({ session, spellId: magicMissileUnitId, slotLevel: 1 });
  const allocationHole = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
    "spellTargetAllocation",
  );
  const darts: readonly { targetId: CombatantId; count: number }[] = [
    { targetId: spellTargetId, count: 2 },
    { targetId: SECOND_TARGET_ID, count: 1 },
  ];
  const fills: readonly BattleFill[] = [
    {
      kind: "spellTargetAllocation",
      holeId: allocationHole.holeId,
      value: { allocations: darts },
      spatialFacts: darts.map(({ targetId }) => ({
        kind: "spellTarget" as const,
        casterId: spellCasterId,
        targetId,
        sourceProcedureRef: act.subject.procedureRef,
      })),
    },
    {
      kind: "targetSpatialFacts",
      holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [],
    },
  ];
  const hole = requireResultHole(
    resolveBattleSubject({ state: session.state, subject: act.subject, fills }),
    "rolledDice",
  );
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [...fills, damageRoll],
    });
  return { hole, resolve };
}

/**
 * A Wizard 10 Evoker's readied Magic Missile, released on the target's turn
 * with all three darts at the target, up to the release's damage roll hole.
 */
function readiedMagicMissileDamageRoll() {
  const session = spellBattle({
    preparedSpells: [spellRecord(magicMissileUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    ...evokerCaster(),
    targetHp: AREA_TARGET_HP,
    targetMaxHp: AREA_TARGET_HP,
  });
  const act = spellAct({ session, spellId: magicMissileUnitId, slotLevel: 1 });
  const readied = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: { ...act.subject, mode: { tag: "ready", trigger: "attackHit" } },
      fills: [],
    }),
  ).state;
  const targetTurn = requireResolved(
    endTurn({ state: readied, actorId: spellCasterId }),
  ).state;
  const release: BattleSubject = {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "releaseReadiedSpell",
    readiedSpellCasterId: spellCasterId,
    procedureRef: act.subject.procedureRef,
  };
  const allocationHole = requireResultHole(
    resolveBattleSubject({ state: targetTurn, subject: release, fills: [] }),
    "spellTargetAllocation",
  );
  const fills: readonly BattleFill[] = [
    {
      kind: "spellTargetAllocation",
      holeId: allocationHole.holeId,
      value: { allocations: [{ targetId: spellTargetId, count: 3 }] },
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: spellCasterId,
          targetId: spellTargetId,
          sourceProcedureRef: act.subject.procedureRef,
        },
      ],
    },
  ];
  const hole = requireResultHole(
    resolveBattleSubject({ state: targetTurn, subject: release, fills }),
    "rolledDice",
  );
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: targetTurn,
      subject: release,
      fills: [...fills, damageRoll],
    });
  return { hole, resolve };
}

describe("battle runtime: Empowered Evocation on Magic Missile", () => {
  test("adds the modifier once to a readied Magic Missile's released darts", () => {
    const { hole, resolve } = readiedMagicMissileDamageRoll();
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    const result = resolve(
      withChosenModifier(damageRollFillWithGroups(hole, [[1, 2, 3]]), option),
    );
    // Three darts: 1 + 1, 2 + 1 and 3 + 1, plus Intelligence +4 once.
    expect(hpAfter(result, spellTargetId)).toBe(AREA_TARGET_HP - 13);
  });

  test("offers the Intelligence modifier on each target's darts", () => {
    const { hole } = magicMissileDamageRoll();
    expect(offeredModifiers(hole)).toEqual([
      expect.objectContaining({ groupIndex: 0, abilityModifier: 4 }),
      expect.objectContaining({ groupIndex: 1, abilityModifier: 4 }),
    ]);
  });

  test("adds the modifier once, to the chosen dart's target only", () => {
    const { hole, resolve } = magicMissileDamageRoll();
    const [option] = offeredModifiers(hole) ?? [];
    const result = resolve(
      withChosenModifier(damageRollFillWithGroups(hole, [[2, 3], [4]]), option),
    );
    // Two darts: 2 + 1 and 3 + 1, plus Intelligence +4 once.
    expect(hpAfter(result, spellTargetId)).toBe(AREA_TARGET_HP - 11);
    // One dart: 4 + 1.
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(AREA_TARGET_HP - 5);
  });

  test("adds the modifier to a later target's darts, labelled by target", () => {
    const { hole, resolve } = magicMissileDamageRoll();
    const [, second] = offeredModifiers(hole) ?? [];
    if (second === undefined) throw new Error("Expected a second option.");
    expect(second.label).toContain(SECOND_TARGET_ID);
    const result = resolve(
      withChosenModifier(damageRollFillWithGroups(hole, [[2, 3], [4]]), second),
    );
    // Two darts: 2 + 1 and 3 + 1.
    expect(hpAfter(result, spellTargetId)).toBe(AREA_TARGET_HP - 7);
    // One dart: 4 + 1, plus Intelligence +4.
    expect(hpAfter(result, SECOND_TARGET_ID)).toBe(AREA_TARGET_HP - 9);
  });

  test("round-trips the allocated roll's offered and chosen modifiers through the codecs", () => {
    const { hole } = magicMissileDamageRoll();
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const fill = withChosenModifier(
      damageRollFillWithGroups(hole, [[2, 3], [4]]),
      option,
    );
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeUnknownSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeUnknownSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });

  test("rejects the modifier on two targets' darts", () => {
    const { hole, resolve } = magicMissileDamageRoll();
    const [first, second] = offeredModifiers(hole) ?? [];
    if (first === undefined || second === undefined) {
      throw new Error("Expected a modifier for each target.");
    }
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[2, 3], [4]]),
        spellDamageRollAbilityModifiers: [
          { procedureRef: first.procedureRef, groupIndex: first.groupIndex },
          { procedureRef: second.procedureRef, groupIndex: second.groupIndex },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });
});

/**
 * A Fire-affinity Sorcerer's Heat Metal on a creature's armor, up to its
 * damage roll hole.
 */
function heatMetalDamageRoll() {
  const session = spellBattle({
    preparedSpells: [spellRecord(heatMetalUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    ...affinityCasterOptions("fire"),
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: heatMetalUnitId, slotLevel: 2 });
  const objectFill = spellManufacturedMetalObjectTargetFill({
    hole: requireHole(act.initialHoles, "objectTargetChoice"),
    objectId: battleObjectId("elemental-affinity-heated-armor"),
    spellId: heatMetalUnitId,
    casterId: spellCasterId,
  });
  const contactFill = spellObjectContactTargetsFill({
    hole: requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [objectFill],
      }),
      "objectContactTargets",
    ),
    targetIds: [spellTargetId],
  });
  const fills = [objectFill, contactFill];
  const hole = requireResultHole(
    resolveBattleSubject({ state: session.state, subject: act.subject, fills }),
    "rolledDice",
  );
  const resolve = (damageRoll: Extract<BattleFill, { kind: "rolledDice" }>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [...fills, damageRoll],
    });
  return { session, hole, resolve };
}

describe("battle runtime: Elemental Affinity on Heat Metal's casting", () => {
  test("adds the Charisma modifier to the damage roll at casting", () => {
    const { hole, resolve } = heatMetalDamageRoll();
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    // 2d8 rolled as 3 + 4, plus Charisma +3.
    expect(
      hpAfter(
        resolve(
          withChosenModifier(damageRollFillWithGroups(hole, [[3, 4]]), option),
        ),
        spellTargetId,
      ),
    ).toBe(TARGET_HP - 10);
  });

  test("rejects the same modifier twice on the damage roll", () => {
    const { hole, resolve } = heatMetalDamageRoll();
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const chosen = {
      procedureRef: option.procedureRef,
      groupIndex: option.groupIndex,
    };
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, [[3, 4]]),
        spellDamageRollAbilityModifiers: [chosen, chosen],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });
});

const EVOKER_DABBLER_FEAT = {
  id: parseSharedUnitId("feat_synthetic_evoker_dabbler"),
  kind: "feat",
  category: "origin",
  name: "Synthetic Evoker Dabbler",
  provenance: { kind: "synthetic-test", section: "spell access source" },
  mechanics: { family: "magic_initiate", spellList: "wizard" },
} as const;

/**
 * A synthetic Wizard-list feat's spells (Fire Bolt, Ray of Frost and Burning
 * Hands with its one free cast) on the Wizard 10 Evoker.
 */
function evokerWithWizardFeatSpells(): Partial<
  Parameters<typeof spellBattle>[0]
> {
  const wizard = unitLibrary.requireUnit("class_wizard");
  if (
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation"
  ) {
    throw new Error("Expected the Wizard class's spell list.");
  }
  const burningHands = spellRecord("burning_hands");
  const caster = evokerCaster();
  return {
    ...caster,
    casterUnitRefs: [
      ...(caster.casterUnitRefs ?? []),
      { unit: EVOKER_DABBLER_FEAT, supportProfiles: [] },
    ],
    casterResources: [
      {
        unit: EVOKER_DABBLER_FEAT,
        spellAccessFreeCast: { spellId: burningHands.id, count: 1 },
        usesRemaining: 1,
      },
    ],
    casterSpellAccesses: [
      {
        source: {
          tag: "feat",
          sourceUnit: EVOKER_DABBLER_FEAT,
          spellList: {
            className: wizard.className,
            ...classSpellListForSpellcastingClassRecord(wizard),
          },
        },
        spellcastingAbilityModifier: 4,
        cantrips: [spellRecord(FIRE_BOLT_UNIT_ID), spellRecord("ray_of_frost")],
        levelOneSpell: burningHands,
      },
    ],
  };
}

/**
 * A Wizard 10 Evoker's Fire Bolt, a Wizard cantrip or a feat's, hitting the
 * target, up to its damage roll hole.
 */
function evokerFireBoltDamageRoll(source: "wizardCantrip" | "featCantrip") {
  const session = spellBattle({
    ...(source === "wizardCantrip"
      ? { cantrips: [spellRecord(FIRE_BOLT_UNIT_ID)], ...evokerCaster() }
      : evokerWithWizardFeatSpells()),
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  return spellAttackDamageRoll(session, {
    spellId: FIRE_BOLT_UNIT_ID,
    total: 25,
    natural: 15,
  });
}

/** Acid Arrow hitting the target, up to the end of the target's next turn. */
function acidArrowLaterDamageRoll(takeModifierOnHit: boolean) {
  const { hole, resolve } = spellAttackDamageRoll(
    affinityCaster("acid").session,
    { spellId: acidArrowUnitId, slotLevel: 2, total: 25, natural: 15 },
  );
  const [option] = offeredModifiers(hole) ?? [];
  if (option === undefined) throw new Error("Expected an offered modifier.");
  const hitRoll = damageRollFillWithGroups(hole, [[1, 1, 1, 1]]);
  const hit = requireResolved(
    resolve(takeModifierOnHit ? withChosenModifier(hitRoll, option) : hitRoll),
  ).state;
  const targetTurn = requireResolved(
    endTurn({ state: hit, actorId: spellCasterId }),
  ).state;
  const endTargetTurn = (fills: readonly BattleFill[]) =>
    endTurn({ state: targetTurn, actorId: spellTargetId, fills });
  const laterHole = requireResultHole(endTargetTurn([]), "rolledDice");
  return {
    hitOption: option,
    hpAfterHit: Number(requireCombatant(targetTurn, spellTargetId).hp),
    laterHole,
    endTargetTurn,
  };
}

describe("battle runtime: the modifier on a lasting spell's later damage roll", () => {
  test("offers it on Acid Arrow's later roll when the hit didn't take it", () => {
    const { hpAfterHit, laterHole, endTargetTurn } =
      acidArrowLaterDamageRoll(false);
    const [option, ...others] = offeredModifiers(laterHole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    // 2d4 rolled as 2 + 2, plus Charisma +3.
    const later = requireResolved(
      endTargetTurn([
        withChosenModifier(
          damageRollFillWithGroups(laterHole, [[2, 2]]),
          option,
        ),
      ]),
    ).state;
    expect(Number(requireCombatant(later, spellTargetId).hp)).toBe(
      hpAfterHit - 7,
    );
  });

  test("offers nothing on Acid Arrow's later roll once the hit took it", () => {
    const { hitOption, laterHole, endTargetTurn } =
      acidArrowLaterDamageRoll(true);
    expect(offeredModifiers(laterHole)).toBeUndefined();
    expect(
      endTargetTurn([
        withChosenModifier(
          damageRollFillWithGroups(laterHole, [[2, 2]]),
          hitOption,
        ),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });
});

/** Heat Metal cast, then repeated on the caster's next turn up to its roll. */
function heatMetalRepeatDamageRoll(takeModifierAtCasting: boolean) {
  const { session, hole, resolve } = heatMetalDamageRoll();
  const [option] = offeredModifiers(hole) ?? [];
  if (option === undefined) throw new Error("Expected an offered modifier.");
  const castRoll = damageRollFillWithGroups(hole, [[1, 1]]);
  const cast = requireResolved(
    resolve(
      takeModifierAtCasting ? withChosenModifier(castRoll, option) : castRoll,
    ),
  ).state;
  const targetTurn = requireResolved(
    endTurn({ state: cast, actorId: spellCasterId }),
  ).state;
  const casterTurn = requireResolved(
    endTurn({ state: targetTurn, actorId: spellTargetId }),
  ).state;
  const repeat = bonusSpellAct({
    session: battleRuntimeSessionForTest({
      state: casterTurn,
      context: session.context,
    }),
    spellId: heatMetalUnitId,
  });
  const contactFill = spellObjectContactTargetsFill({
    hole: requireHole(repeat.initialHoles, "objectContactTargets"),
    targetIds: [spellTargetId],
  });
  const resolveRepeat = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: casterTurn,
      subject: repeat.subject,
      fills: [contactFill, ...fills],
    });
  return {
    castOption: option,
    hpBeforeRepeat: Number(requireCombatant(casterTurn, spellTargetId).hp),
    repeatHole: requireResultHole(resolveRepeat([]), "rolledDice"),
    resolveRepeat,
  };
}

describe("battle runtime: the modifier on Heat Metal's later turns", () => {
  test("offers it on a later turn's roll when the casting's roll didn't take it", () => {
    const { hpBeforeRepeat, repeatHole, resolveRepeat } =
      heatMetalRepeatDamageRoll(false);
    const [option, ...others] = offeredModifiers(repeatHole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(others).toEqual([]);
    // 2d8 rolled as 3 + 4, plus Charisma +3.
    expect(
      hpAfter(
        resolveRepeat([
          withChosenModifier(
            damageRollFillWithGroups(repeatHole, [[3, 4]]),
            option,
          ),
        ]),
        spellTargetId,
      ),
    ).toBe(hpBeforeRepeat - 10);
  });

  test("records a later turn's use against the casting", () => {
    const { repeatHole, resolveRepeat } = heatMetalRepeatDamageRoll(false);
    const [option] = offeredModifiers(repeatHole) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    const repeated = requireResolved(
      resolveRepeat([
        withChosenModifier(
          damageRollFillWithGroups(repeatHole, [[3, 4]]),
          option,
        ),
      ]),
    ).state;
    const targetTurn = requireResolved(
      endTurn({ state: repeated, actorId: spellCasterId }),
    ).state;
    const casterTurn = requireResolved(
      endTurn({ state: targetTurn, actorId: spellTargetId }),
    ).state;
    const caster = requireCombatant(casterTurn, spellCasterId);
    if (caster.origin.kind !== "character") {
      throw new Error("Expected a character caster.");
    }
    expect(caster.origin.spellDamageRollAbilityModifierUses).toEqual([
      {
        featureProcedureRef: option.procedureRef,
        casting: expect.objectContaining({
          castOn: { actorId: spellCasterId, round: 1 },
        }),
      },
    ]);
  });

  test("offers nothing on a later turn's roll once the casting's roll took it", () => {
    const { castOption, repeatHole, resolveRepeat } =
      heatMetalRepeatDamageRoll(true);
    expect(offeredModifiers(repeatHole)).toBeUndefined();
    expect(
      resolveRepeat([
        withChosenModifier(
          damageRollFillWithGroups(repeatHole, [[3, 4]]),
          castOption,
        ),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });
});

/**
 * The target's start-of-turn spell damage from the caster's Acid Arrow
 * procedure cast this turn (a Searing Smite-style effect), up to its roll.
 */
function turnStartSpellDamageRoll(
  recordedUses: (
    castOn: BattleTurnAnchor,
    spellProcedureRef: BattleProcedureExecutionRef,
  ) => readonly BattleSpellDamageRollAbilityModifierUse[],
) {
  const { session } = affinityCaster("acid");
  const spellProcedureRef = spellAct({
    session,
    spellId: acidArrowUnitId,
    slotLevel: 2,
  }).subject.procedureRef;
  const castOn = { actorId: spellCasterId, round: Round(1) };
  const withEffect = battleStateWithAllocatedEffectForTest({
    state: session.state,
    ownerId: spellTargetId,
    effect: {
      kind: "spellTurnStartDamageAndSave",
      source: "afterHitTimedDamageAndSave",
      sourceProcedureRef: spellProcedureRef,
      sourceCombatantId: spellCasterId,
      damage: { expr: { dice: 1, dieSize: 6 }, damageType: "acid" },
      save: {
        ability: "con",
        dc: { kind: "caster_spell_save_dc" },
        successEnds: "spell",
      },
      castOn,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
    },
  });
  const caster = requireCombatant(withEffect, spellCasterId);
  if (caster.origin.kind !== "character") {
    throw new Error("Expected a character caster.");
  }
  const state: BattleState = {
    ...withEffect,
    combatants: new Map(withEffect.combatants).set(spellCasterId, {
      ...caster,
      origin: {
        ...caster.origin,
        spellDamageRollAbilityModifierUses: recordedUses(
          castOn,
          spellProcedureRef,
        ),
      },
    }),
  };
  return requireResultHole(
    endTurn({ state, actorId: spellCasterId }),
    "rolledDice",
  );
}

/**
 * Two end-of-turn damage rolls of one Acid Arrow casting on the target, up to
 * the end of the target's turn that rolls both.
 */
function twoEndOfTurnRollsOfOneCasting() {
  const { session } = affinityCaster("acid");
  const sourceProcedureRef = spellAct({
    session,
    spellId: acidArrowUnitId,
    slotLevel: 2,
  }).subject.procedureRef;
  const effect = {
    kind: "spellTurnEndDamage" as const,
    sourceProcedureRef,
    sourceCombatantId: spellCasterId,
    damage: { expr: { dice: 2, dieSize: 4 }, damageType: "acid" as const },
    castOn: { actorId: spellCasterId, round: Round(1) },
    expiresAt: {
      kind: "endOfTurn" as const,
      combatantId: spellTargetId,
      round: Round(1),
    },
  };
  const withEffects = battleStateWithAllocatedEffectForTest({
    state: battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: spellTargetId,
      effect,
    }),
    ownerId: spellTargetId,
    effect,
  });
  const targetTurn = requireResolved(
    endTurn({ state: withEffects, actorId: spellCasterId }),
  ).state;
  const endTargetTurn = (fills: readonly BattleFill[]) =>
    endTurn({ state: targetTurn, actorId: spellTargetId, fills });
  const result = endTargetTurn([]);
  if (result.tag !== "needsHoles") throw new Error("Expected damage rolls.");
  const rolls = battleResolutionHolesForTest(result).filter(
    (hole): hole is Extract<BattleHole, { kind: "rolledDice" }> =>
      hole.kind === "rolledDice",
  );
  return { rolls, endTargetTurn };
}

describe("battle runtime: the modifier on one turn's several later rolls", () => {
  test("offers it on each roll of the casting but takes it on one only", () => {
    const { rolls, endTargetTurn } = twoEndOfTurnRollsOfOneCasting();
    const [first, second] = rolls;
    if (first === undefined || second === undefined) {
      throw new Error("Expected two end-of-turn damage rolls.");
    }
    const [option] = offeredModifiers(first) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(offeredModifiers(second)).toHaveLength(1);
    const firstRoll = damageRollFillWithGroups(first, [[2, 2]]);
    const secondRoll = damageRollFillWithGroups(second, [[2, 2]]);
    expect(
      endTargetTurn([
        withChosenModifier(firstRoll, option),
        withChosenModifier(secondRoll, option),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
    expect(
      targetHp(
        endTargetTurn([withChosenModifier(firstRoll, option), secondRoll]),
      ),
    ).toBe(TARGET_HP - 11);
  });
});

describe("battle runtime: the modifier on a spell's start-of-turn damage", () => {
  test("offers it when the casting hasn't used it", () => {
    const [option, ...others] =
      offeredModifiers(turnStartSpellDamageRoll(() => [])) ?? [];
    expect(others).toEqual([]);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
  });

  test("offers nothing once the casting used it", () => {
    const [option] = offeredModifiers(turnStartSpellDamageRoll(() => [])) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(
      offeredModifiers(
        turnStartSpellDamageRoll((castOn, spellProcedureRef) => [
          {
            featureProcedureRef: option.procedureRef,
            casting: { spellProcedureRef, castOn },
          },
        ]),
      ),
    ).toBeUndefined();
  });

  test("offers it again for another casting of the same spell", () => {
    const [option] = offeredModifiers(turnStartSpellDamageRoll(() => [])) ?? [];
    if (option === undefined) throw new Error("Expected an offered modifier.");
    expect(
      offeredModifiers(
        turnStartSpellDamageRoll((castOn, spellProcedureRef) => [
          {
            featureProcedureRef: option.procedureRef,
            casting: {
              spellProcedureRef,
              // Cast on the target's turn: a readied release, say.
              castOn: { ...castOn, actorId: spellTargetId },
            },
          },
        ]),
      ),
    ).toHaveLength(1);
  });
});
