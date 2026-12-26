import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleStateWithAllocatedEffectForTest,
  characterBattleFeatureInitForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
  type TestAntimagicFieldAuraMembership,
} from "./antimagic-field.test-support.ts";
import { battleActUnitPresentation } from "./battle-act-composition.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-magic-suppression-magical-effect-interdiction
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ANTIMAGIC_FIELD_MAGICAL_EFFECT_INTERDICTION
import { classLevel, Hp, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  OTHER_MAGICAL_EFFECT_SOURCE,
  SPELL_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
} from "./battle-reducer/magic-suppression-magical-effect-interdiction.ts";
import {
  burningHandsUnitId,
  clericChannelDivinityUnitId,
  clericPreserveLifeUnitId,
  cureWoundsUnitId,
  heatMetalUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  knownWillingSpellTargetFill,
  savingThrowOutcomeFill,
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleAreaId,
  battleId,
  battleObjectId,
  battleUnitRefWithSupportProfiles,
  combatantId,
  discoverBattleActs,
  endTurn,
  startBattle,
  type BattleFill,
  type BattleHitPointHealingPoolDistributionHole,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import { battleMagicActionHealingPoolSupportForUnit } from "./unit-feature-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

const antimagicFieldAreaId = battleAreaId(
  "antimagic-magical-effect-interdiction-area",
);
const preserveLifeUnit = unitLibrary.requireUnit(clericPreserveLifeUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const preserveLifeUnitRef = preserveLifeUnitRefWithSupport();
const magicalEffectRefusal =
  "Magical effects can't target or otherwise affect things inside a magic-suppression area.";

describe("Antimagic Field magical-effect interdiction", () => {
  // The aura is up in each case; the target stands outside it.
  test("allows a spell target outside the aura", () => {
    const session = sessionWithTargetOutsideAura(
      spellBattle({
        preparedSpells: [spellRecord(cureWoundsUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
        targetHp: 1,
        targetMaxHp: 20,
      }),
    );
    const act = spellAct({ session, spellId: cureWoundsUnitId, slotLevel: 1 });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    expect(targetHole.choices).toContain(spellTargetId);
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          knownWillingSpellTargetFill(
            targetHole,
            cureWoundsUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "rolledDice",
    );
  });

  test("allows spell area delivery to a creature outside the aura", () => {
    const session = sessionWithTargetOutsideAura(
      spellBattle({
        preparedSpells: [spellRecord(burningHandsUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
    );
    const act = spellAct({
      session,
      spellId: burningHandsUnitId,
      slotLevel: 1,
    });

    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          savingThrowOutcomeFill(
            requireHole(act.initialHoles, "savingThrowOutcome"),
            [
              {
                targetId: spellTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ],
          ),
        ],
      }),
      "rolledDice",
    );
  });

  test("allows object-contact spell delivery to a creature outside the aura", () => {
    const session = sessionWithTargetOutsideAura(
      spellBattle({
        preparedSpells: [spellRecord(heatMetalUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        targetHp: 20,
        targetMaxHp: 20,
      }),
    );
    const act = spellAct({ session, spellId: heatMetalUnitId, slotLevel: 2 });
    const objectFill = spellManufacturedMetalObjectTargetFill({
      hole: requireHole(act.initialHoles, "objectTargetChoice"),
      objectId: battleObjectId("antimagic-field-heat-metal-outside-chain"),
      spellId: heatMetalUnitId,
      casterId: spellCasterId,
    });
    const contactHole = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [objectFill],
      }),
      "objectContactTargets",
    );

    expect(contactHole.choices).toContain(spellTargetId);
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          objectFill,
          spellObjectContactTargetsFill({
            hole: contactHole,
            targetIds: [spellTargetId],
          }),
        ],
      }),
      "rolledDice",
    );
  });

  test("allows other magical-effect targets outside the aura", () => {
    const session = sessionWithTargetOutsideAura(preserveLifeBattle());
    const act = preserveLifeAct(session);
    const distribution = requireHole(
      act.initialHoles,
      "hitPointHealingDistribution",
    );

    expect(distribution.choices).toContain(spellTargetId);
    const result = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        preserveLifeDistributionFill(distribution, [
          { targetId: spellTargetId, hitPoints: 1 },
        ]),
      ],
    });
    if (result.tag !== "resolved") {
      throw new Error(`Expected Preserve Life to resolve, got ${result.tag}.`);
    }
    expect(Number(result.state.combatants.get(spellTargetId)?.hp)).toBe(3);
  });

  test("rejects a spell target selected inside the aura", () => {
    const session = activeAntimagicAuraSession(
      spellBattle({
        preparedSpells: [spellRecord(cureWoundsUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
        targetHp: 1,
        targetMaxHp: 20,
      }),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );
    const act = spellAct({
      session,
      spellId: cureWoundsUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    expect(targetHole.choices).not.toContain(spellTargetId);
    expect(
      magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
        state: session.state,
        source: SPELL_MAGICAL_EFFECT_SOURCE,
        targetIds: [spellTargetId],
      }),
    ).toBe(true);
    expect(
      magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
        state: session.state,
        source: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
        targetIds: [spellTargetId],
      }),
    ).toBe(true);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          knownWillingSpellTargetFill(
            targetHole,
            cureWoundsUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Spell target must be a combatant within the selected spell's supported range.",
    });
  });

  test("rejects spell area delivery to an affected creature inside the aura", () => {
    const session = activeAntimagicAuraSession(
      spellBattle({
        preparedSpells: [spellRecord(burningHandsUnitId)],
        spellSlots: [{ spellLevel: 1, count: 1 }],
      }),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );
    const act = spellAct({
      session,
      spellId: burningHandsUnitId,
      slotLevel: 1,
    });
    const save = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          savingThrowOutcomeFill(save, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: magicalEffectRefusal,
    });
  });

  test("rejects object-contact spell delivery to a contact creature inside the aura", () => {
    const objectId = battleObjectId("antimagic-field-heat-metal-chain");
    const session = activeAntimagicAuraSession(
      spellBattle({
        preparedSpells: [spellRecord(heatMetalUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        targetHp: 20,
        targetMaxHp: 20,
      }),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );
    const act = spellAct({
      session,
      spellId: heatMetalUnitId,
      slotLevel: 2,
    });
    const objectFill = spellManufacturedMetalObjectTargetFill({
      hole: requireHole(act.initialHoles, "objectTargetChoice"),
      objectId,
      spellId: heatMetalUnitId,
      casterId: spellCasterId,
    });
    const contactHole = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [objectFill],
      }),
      "objectContactTargets",
    );

    expect(contactHole.choices).not.toContain(spellTargetId);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          objectFill,
          spellObjectContactTargetsFill({
            hole: contactHole,
            targetIds: [spellTargetId],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: magicalEffectRefusal,
    });
  });

  test("rejects repeated object-contact spell delivery to a contact creature inside the aura", () => {
    const objectId = battleObjectId("antimagic-field-heat-metal-repeat-chain");
    const initialSession = spellBattle({
      preparedSpells: [spellRecord(heatMetalUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const act = spellAct({
      session: initialSession,
      spellId: heatMetalUnitId,
      slotLevel: 2,
    });
    const objectFill = spellManufacturedMetalObjectTargetFill({
      hole: requireHole(act.initialHoles, "objectTargetChoice"),
      objectId,
      spellId: heatMetalUnitId,
      casterId: spellCasterId,
    });
    const contactHole = requireResultHole(
      resolveBattleSubject({
        state: initialSession.state,
        subject: act.subject,
        fills: [objectFill],
      }),
      "objectContactTargets",
    );
    const cast = resolveBattleSubject({
      state: initialSession.state,
      subject: act.subject,
      fills: [
        objectFill,
        spellObjectContactTargetsFill({ hole: contactHole, targetIds: [] }),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected no-contact Heat Metal cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Heat Metal caster End Turn to resolve.");
    }
    const casterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected Heat Metal target End Turn to resolve.");
    }
    const session = activeAntimagicAuraSession(
      battleRuntimeSessionForTest({
        ...initialSession,
        state: casterTurn.state,
      }),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );
    const repeat = bonusSpellAct({ session, spellId: heatMetalUnitId });
    const repeatContactHole = requireHole(
      repeat.initialHoles,
      "objectContactTargets",
    );

    expect(repeatContactHole.choices).not.toContain(spellTargetId);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: repeat.subject,
        fills: [
          spellObjectContactTargetsFill({
            hole: repeatContactHole,
            targetIds: [spellTargetId],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: magicalEffectRefusal,
    });
  });

  test("rejects other magical-effect targets inside the aura without spell identity", () => {
    const session = activeAntimagicAuraSession(
      preserveLifeBattle(),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );
    const act = preserveLifeAct(session);
    const distribution = requireHole(
      act.initialHoles,
      "hitPointHealingDistribution",
    );

    expect(distribution.choices).not.toContain(spellTargetId);
    expect(
      magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
        state: session.state,
        source: OTHER_MAGICAL_EFFECT_SOURCE,
        targetIds: [spellTargetId],
      }),
    ).toBe(true);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          preserveLifeDistributionFill(distribution, [
            { targetId: spellTargetId, hitPoints: 1 },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: magicalEffectRefusal,
    });
  });
});

function activeAntimagicAuraSession(
  session: BattleRuntimeSession,
  aura: TestAntimagicFieldAuraMembership,
): BattleRuntimeSession {
  const sourceBefore = session.state.combatants.get(aura.sourceCombatantId);
  if (sourceBefore === undefined) {
    throw new Error("Antimagic Field test source must be in the battle.");
  }
  const state = battleStateWithAllocatedEffectForTest({
    state: session.state,
    ownerId: aura.sourceCombatantId,
    effect: magicSuppressionEmanationEffectTemplateForTest({
      areaId: antimagicFieldAreaId,
      aura,
    }),
  });
  expect(
    Number(state.combatants.get(aura.sourceCombatantId)?.nextEffectOrdinal),
  ).toBe(Number(sourceBefore.nextEffectOrdinal) + 1);
  return battleRuntimeSessionForTest({
    ...session,
    state,
  });
}

function sessionWithTargetOutsideAura(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  return activeAntimagicAuraSession(
    session,
    magicSuppressionEmanationMembershipForTest({
      sourceCombatantId: spellTargetId,
      originIncluded: false,
      nonOriginCombatantIds: [],
    }),
  );
}

function preserveLifeBattle(): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("antimagic-field-magical-effect-preserve-life"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Life Cleric",
        initiative: 20,
        classLevels: [{ className: "cleric", level: classLevel(3) }],
        currentHp: Hp(20),
        maxHp: Hp(20),
        characterUnitRefs: [preserveLifeUnitRef],
        unitFeatures: [
          characterBattleFeatureInitForTest(preserveLifeUnit, [
            { className: "cleric", level: classLevel(3) },
          ]),
        ],
        resources: [{ unit: channelDivinityUnit, usesRemaining: 2 }],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
        currentHp: Hp(2),
        maxHp: Hp(20),
      }),
      characterCreature({
        combatantId: combatantId("antimagic-magical-effect-other-target"),
        displayName: "Other Target",
        initiative: 9,
        currentHp: Hp(3),
        maxHp: Hp(20),
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function preserveLifeAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId &&
      battleActUnitPresentation(candidate)?.unitId === clericPreserveLifeUnitId,
  );
  if (act === undefined) {
    throw new Error("Expected Preserve Life act.");
  }
  return act;
}

function preserveLifeDistributionFill(
  hole: BattleHitPointHealingPoolDistributionHole,
  allocations: readonly {
    readonly targetId: CombatantId;
    readonly hitPoints: number;
  }[],
): Extract<BattleFill, { readonly kind: "hitPointHealingDistribution" }> {
  return {
    kind: "hitPointHealingDistribution",
    holeId: hole.holeId,
    value: {
      allocations: allocations.map((allocation) => ({
        targetId: allocation.targetId,
        hitPoints: Hp(allocation.hitPoints),
      })),
    },
    spatialFacts: allocations
      .filter((allocation) => allocation.targetId !== spellCasterId)
      .map((allocation) => ({
        kind: "magicActionHealingPoolTargetWithinRange" as const,
        actorId: spellCasterId,
        targetId: allocation.targetId,
        sourceProcedureRef: hole.healingPool.sourceProcedureRef,
        rangeFeet: movementFeet(30),
      })),
  };
}

function preserveLifeUnitRefWithSupport() {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(clericPreserveLifeUnitId) },
    unit: preserveLifeUnit,
    classLevels: [{ className: "cleric", level: classLevel(3) }],
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const support = battleMagicActionHealingPoolSupportForUnit(preserveLifeUnit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Preserve Life Magic Action support.");
  }
  expect(unitRef.success.supportProfiles).toContainEqual(support);
  return unitRef.success;
}
