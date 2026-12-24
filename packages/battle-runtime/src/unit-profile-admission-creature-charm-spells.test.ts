import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV30C animal_friendship
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV37 charm_person
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-CHARM-MONSTER charm_monster
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.creature-type-protection-and-charm
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import type { BattleState } from "./index.ts";
import { describe, expect, test } from "vitest";
import {
  animalFriendshipUnitId,
  charmMonsterUnitId,
  charmPersonUnitId,
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveWeaponAttack,
  statBlockWithCreatureType,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  resolvedAnimalFriendshipState,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  applyPreparedSlotSpellDamage,
  combatantId,
  elapsedTimeTicks,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

describe("SRDINV30C deterministic creature charm Spell Unit admission", () => {
  test("animal friendship only admits Beast targets and applies Charmed on a failed Wisdom save", () => {
    const spell = spellRecord(animalFriendshipUnitId);
    const beastId = combatantId("unit-profile-animal-friendship-beast");
    const humanoidId = combatantId("unit-profile-animal-friendship-humanoid");
    const state = spellBattle({
      preparedSpells: [spell],
      statBlockTargets: [
        {
          combatantId: beastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 9,
        },
        {
          combatantId: humanoidId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 8,
        },
      ],
    });
    const act = spellAct({ session: state, spellId: animalFriendshipUnitId });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");

    expect(targetHole.choices).toContain(beastId);
    expect(targetHole.choices).not.toContain(humanoidId);
    expect(targetHole).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 1 }),
    );

    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      animalFriendshipUnitId,
      [beastId],
    );
    const awaitingSave = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [targetFill],
    });
    const saveHole = requireResultHole(awaitingSave, "savingThrowOutcome");

    expect(saveHole).toMatchObject({ ability: "wis" });

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          { targetId: beastId, succeeded: false, withoutRoll: true as const },
        ]),
      ],
    });

    if (resolved.tag !== "resolved") {
      throw new Error(
        resolved.tag === "invalid"
          ? `Expected Animal Friendship to resolve: ${resolved.message}`
          : "Expected Animal Friendship to resolve.",
      );
    }
    expect(resolved).toMatchObject({ tag: "resolved" });
    expect(
      resolved.state.combatants.get(beastId)?.activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        sourceProcedureRef: spellProcedureRef(act),
        sourceCombatantId: spellCasterId,
        conditions: ["charmed"],
        expiresAt: expect.objectContaining({ kind: "duration" }),
      }),
    );
    expect(
      optionalCombatantConditions(resolved.state.combatants.get(beastId)),
    ).toEqual(expect.objectContaining({ charmed: true }));
  });
  test("animal friendship scales target count by slot level", () => {
    const spell = spellRecord(animalFriendshipUnitId);
    const firstBeastId = combatantId("unit-profile-animal-friendship-beast-1");
    const secondBeastId = combatantId("unit-profile-animal-friendship-beast-2");
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      statBlockTargets: [
        {
          combatantId: firstBeastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 9,
        },
        {
          combatantId: secondBeastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 8,
        },
      ],
    });
    const act = spellAct({
      session: state,
      spellId: animalFriendshipUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");

    expect(targetHole).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 2 }),
    );
    expect(targetHole.choices).toEqual(
      expect.arrayContaining([firstBeastId, secondBeastId]),
    );
  });
  test("animal friendship ends when the caster damages the target with a spell", () => {
    const animalFriendship = spellRecord(animalFriendshipUnitId);
    const sacredFlame = spellRecord(sacredFlameUnitId);
    const beastId = combatantId("unit-profile-animal-friendship-spell-damage");
    const state = spellBattle({
      preparedSpells: [animalFriendship],
      cantrips: [sacredFlame],
      statBlockTargets: [
        {
          combatantId: beastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 9,
        },
      ],
    });
    const act = spellAct({ session: state, spellId: animalFriendshipUnitId });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      animalFriendshipUnitId,
      [beastId],
    );
    const saveHole = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const charmed = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          { targetId: beastId, succeeded: false, withoutRoll: true as const },
        ]),
      ],
    });
    if (charmed.tag !== "resolved") {
      throw new Error("Expected Animal Friendship to resolve.");
    }
    const defaultTargetTurn = endTurn({
      state: charmed.state,
      actorId: spellCasterId,
    });
    if (defaultTargetTurn.tag !== "resolved") {
      throw new Error("Expected Animal Friendship caster turn to end.");
    }
    const beastTurn = endTurn({
      state: defaultTargetTurn.state,
      actorId: spellTargetId,
    });
    if (beastTurn.tag !== "resolved") {
      throw new Error("Expected default target turn to end.");
    }
    const casterTurn = endTurn({
      state: beastTurn.state,
      actorId: beastId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected beast target turn to end.");
    }

    const damageAct = spellAct({
      session: battleRuntimeSessionForTest({
        state: casterTurn.state,
        context: state.context,
      }),
      spellId: sacredFlameUnitId,
    });
    const damageTarget = requireHole(damageAct.initialHoles, "targetChoice");
    const damageTargetFill = spellTargetFill(
      damageTarget,
      sacredFlameUnitId,
      spellCasterId,
      beastId,
    );
    const damageSave = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject: damageAct.subject,
        fills: [damageTargetFill],
      }),
      "savingThrowOutcome",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject: damageAct.subject,
        fills: [
          damageTargetFill,
          savingThrowOutcomeFill(damageSave, [
            { targetId: beastId, succeeded: false, withoutRoll: true as const },
          ]),
        ],
      }),
      "rolledDice",
    );
    const damaged = resolveBattleSubject({
      state: casterTurn.state,
      subject: damageAct.subject,
      fills: [
        damageTargetFill,
        savingThrowOutcomeFill(damageSave, [
          { targetId: beastId, succeeded: false, withoutRoll: true as const },
        ]),
        damageRollFillWithGroups(damage, [[4]]),
      ],
    });
    expect(damaged).toMatchObject({ tag: "resolved" });
    if (damaged.tag !== "resolved") {
      throw new Error("Expected Sacred Flame damage to resolve.");
    }
    expect(
      withDerivedConditions(damaged.state.combatants.get(beastId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ charmed: true }),
      activeEffects: expect.not.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: spellProcedureRef(act),
        }),
      ]),
    });
  });
  test("animal friendship ends when a caster ally damages the target", () => {
    const allyId = combatantId("unit-profile-animal-friendship-ally");
    const beastId = combatantId("unit-profile-animal-friendship-ally-damaged");
    const charmed = resolvedAnimalFriendshipState(beastId, [
      {
        combatantId: allyId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 8,
      },
    ]);
    const sourceProcedureRef = spellConditionProcedureRef(
      charmed,
      beastId,
      spellCasterId,
    );

    const damaged = applyPreparedSlotSpellDamage(
      charmed,
      beastId,
      { damageAmount: 4, damageTypes: ["slashing"] },
      {
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        damageSourceId: allyId,
        spatialFacts: [],
        relationshipDecisions: [
          {
            kind: "targetDamagedByCasterOrAlly",
            targetId: beastId,
            effectSourceId: spellCasterId,
            sourceIsAlly: true,
          },
        ],
      },
    );

    expect(
      withDerivedConditions(damaged.combatants.get(beastId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ charmed: true }),
      activeEffects: expect.not.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef,
        }),
      ]),
    });
  });
  test("animal friendship ignores damage without the rule-local ally decision", () => {
    const otherId = combatantId("unit-profile-animal-friendship-other-damager");
    const beastId = combatantId("unit-profile-animal-friendship-enemy-damaged");
    const charmed = resolvedAnimalFriendshipState(beastId, [
      {
        combatantId: otherId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 8,
      },
    ]);
    const sourceProcedureRef = spellConditionProcedureRef(
      charmed,
      beastId,
      spellCasterId,
    );

    const damaged = applyPreparedSlotSpellDamage(
      charmed,
      beastId,
      { damageAmount: 4, damageTypes: ["slashing"] },
      {
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        damageSourceId: otherId,
        spatialFacts: [],
      },
    );

    expect(
      withDerivedConditions(damaged.combatants.get(beastId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ charmed: true }),
      activeEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          end: {
            kind: "escape",
            escape: { kind: "targetDamagedByCasterOrAlly" },
          },
          sourceProcedureRef,
        }),
      ]),
    });
  });
  test("evaluates the damage source independently for each effect source", () => {
    const damageSourceId = combatantId(
      "unit-profile-animal-friendship-independent-damager",
    );
    const secondCasterId = combatantId(
      "unit-profile-animal-friendship-second-caster",
    );
    const beastId = combatantId(
      "unit-profile-animal-friendship-independent-target",
    );
    const charmed = resolvedAnimalFriendshipState(beastId, [
      {
        combatantId: damageSourceId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 8,
      },
      {
        combatantId: secondCasterId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 7,
      },
    ]);
    const target = requireCombatant(charmed, beastId);
    const firstEffect = target.activeEffects.find(
      (effect) => effect.kind === "condition",
    );
    if (firstEffect?.kind !== "condition") {
      throw new Error("Expected Animal Friendship effect.");
    }
    const secondCharmed = resolvedAnimalFriendshipState(
      beastId,
      [],
      secondCasterId,
    );
    const secondEffect = requireCombatant(
      secondCharmed,
      beastId,
    ).activeEffects.find(
      (effect) =>
        effect.kind === "condition" &&
        effect.sourceCombatantId === secondCasterId,
    );
    if (secondEffect?.kind !== "condition") {
      throw new Error("Expected second-caster Animal Friendship effect.");
    }
    const twoEffectState = {
      ...charmed,
      combatants: new Map(charmed.combatants).set(beastId, {
        ...target,
        activeEffects: [firstEffect, secondEffect],
      }),
    };

    const damaged = applyPreparedSlotSpellDamage(
      twoEffectState,
      beastId,
      { damageAmount: 4, damageTypes: ["slashing"] },
      {
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        damageSourceId,
        spatialFacts: [],
        relationshipDecisions: [
          {
            kind: "targetDamagedByCasterOrAlly",
            targetId: beastId,
            effectSourceId: spellCasterId,
            sourceIsAlly: true,
          },
        ],
      },
    );

    expect(
      withDerivedConditions(damaged.combatants.get(beastId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ charmed: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          sourceCombatantId: secondCasterId,
          sourceProcedureRef: secondEffect.sourceProcedureRef,
        }),
      ],
    });
  });
  test("animal friendship stores the caster source and damage-break rule without ally lists", () => {
    const beastId = combatantId("unit-profile-animal-friendship-source-shape");
    const charmed = resolvedAnimalFriendshipState(beastId, []);
    const effect = requireCombatant(charmed, beastId).activeEffects.find(
      (candidate) =>
        candidate.kind === "condition" &&
        candidate.sourceCombatantId === spellCasterId,
    );

    expect(effect).toMatchObject({
      kind: "condition",
      end: {
        kind: "escape" as const,
        escape: { kind: "targetDamagedByCasterOrAlly" },
      },
      sourceCombatantId: spellCasterId,
      turnStartDamage: null,
      turnRestriction: null,
    });
    expect(effect).not.toEqual(
      expect.objectContaining({ allyIds: expect.anything() }),
    );
  });
  test("charm person only admits Humanoid targets and gives hostile targets Advantage on the Wisdom save", () => {
    const spell = spellRecord(charmPersonUnitId);
    const beastId = combatantId("unit-profile-charm-person-beast");
    const humanoidId = combatantId("unit-profile-charm-person-humanoid");
    const friendlyHumanoidId = combatantId(
      "unit-profile-charm-person-friendly-humanoid",
    );
    const state = spellBattle({
      preparedSpells: [spell],
      statBlockTargets: [
        {
          combatantId: beastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 9,
        },
        {
          combatantId: humanoidId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 8,
        },
        {
          combatantId: friendlyHumanoidId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 7,
        },
      ],
    });
    const act = spellAct({ session: state, spellId: charmPersonUnitId });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");

    expect(targetHole.choices).toEqual(
      expect.arrayContaining([spellTargetId, humanoidId, friendlyHumanoidId]),
    );
    expect(targetHole.choices).not.toContain(beastId);
    expect(targetHole).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 1 }),
    );
    expect(targetHole.relationshipFactRequest).toEqual({
      kind: "spellTargetIsHostileToCaster",
      casterId: spellCasterId,
      sourceProcedureRef: spellProcedureRef(act),
    });

    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      charmPersonUnitId,
      [friendlyHumanoidId],
      [
        {
          kind: "spellTargetIsHostileToCaster",
          casterId: spellCasterId,
          targetId: friendlyHumanoidId,
          sourceProcedureRef: spellProcedureRef(act),
          targetIsHostileToCaster: true,
        },
      ],
    );
    const saveHole = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );

    expect(saveHole).toMatchObject({
      ability: "wis",
      targetRollModes: expect.arrayContaining([
        { targetId: friendlyHumanoidId, rollMode: "advantage" },
      ]),
    });
    expect(saveHole.targetRollModes).not.toEqual(
      expect.arrayContaining([
        { targetId: spellTargetId, rollMode: "advantage" },
        { targetId: humanoidId, rollMode: "advantage" },
      ]),
    );
  });
  test("charm person applies one-hour spell-owned Charmed and ends when the caster damages the target", () => {
    const spell = spellRecord(charmPersonUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const act = spellAct({ session: state, spellId: charmPersonUnitId });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      charmPersonUnitId,
      [spellTargetId],
    );
    const saveHole = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Charm Person to resolve.");
    }
    expect(
      resolved.state.combatants.get(spellTargetId)?.activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        sourceProcedureRef: spellProcedureRef(act),
        sourceCombatantId: spellCasterId,
        conditions: ["charmed"],
        end: {
          kind: "escape",
          escape: { kind: "targetDamagedByCasterOrAlly" },
        },
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
      }),
    );
    expect(
      optionalCombatantConditions(resolved.state.combatants.get(spellTargetId)),
    ).toEqual(expect.objectContaining({ charmed: true }));

    const afterCasterTurn = resolveBattleSubject({
      state: resolved.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endTurn",
      },
      fills: [],
    });
    if (afterCasterTurn.tag !== "resolved") {
      throw new Error("Expected Charm Person caster end turn to resolve.");
    }
    const afterTargetTurn = resolveBattleSubject({
      state: afterCasterTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    if (afterTargetTurn.tag !== "resolved") {
      throw new Error("Expected Charm Person target end turn to resolve.");
    }

    const damaged = resolveWeaponAttack(afterTargetTurn.state, "Longsword");
    expect(damaged).toMatchObject({ tag: "resolved" });
    if (damaged.tag !== "resolved") {
      throw new Error("Expected caster weapon attack to resolve.");
    }
    expect(
      withDerivedConditions(damaged.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ charmed: true }),
      activeEffects: expect.not.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: spellProcedureRef(act),
        }),
      ]),
    });
    expect(damaged.routeEvents).toEqual(
      expect.arrayContaining([
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "charmSourceDamageBreak",
          holes: [],
          owner: "battleHitPoint",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "charmSourceDamageBreak",
          holes: [],
          owner: "battleConditionLifecycle",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "charmSourceDamageBreak",
          holes: [],
          owner: "battleActiveEffect",
        },
      ]),
    );
  });
  test("charm person ends when the caster damages the target with a spell", () => {
    const charmPerson = spellRecord(charmPersonUnitId);
    const sacredFlame = spellRecord(sacredFlameUnitId);
    const state = spellBattle({
      preparedSpells: [charmPerson],
      cantrips: [sacredFlame],
    });
    const act = spellAct({ session: state, spellId: charmPersonUnitId });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      charmPersonUnitId,
      [spellTargetId],
    );
    const saveHole = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const charmed = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (charmed.tag !== "resolved") {
      throw new Error("Expected Charm Person to resolve.");
    }
    const afterCasterTurn = resolveBattleSubject({
      state: charmed.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endTurn",
      },
      fills: [],
    });
    if (afterCasterTurn.tag !== "resolved") {
      throw new Error("Expected Charm Person caster end turn to resolve.");
    }
    const afterTargetTurn = resolveBattleSubject({
      state: afterCasterTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    if (afterTargetTurn.tag !== "resolved") {
      throw new Error("Expected Charm Person target end turn to resolve.");
    }

    const damageAct = spellAct({
      session: battleRuntimeSessionForTest({
        state: afterTargetTurn.state,
        context: state.context,
      }),
      spellId: sacredFlameUnitId,
    });
    const damageTarget = requireHole(damageAct.initialHoles, "targetChoice");
    const damageTargetFill = spellTargetFill(
      damageTarget,
      sacredFlameUnitId,
      spellCasterId,
      spellTargetId,
    );
    const damageSave = requireResultHole(
      resolveBattleSubject({
        state: afterTargetTurn.state,
        subject: damageAct.subject,
        fills: [damageTargetFill],
      }),
      "savingThrowOutcome",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state: afterTargetTurn.state,
        subject: damageAct.subject,
        fills: [
          damageTargetFill,
          savingThrowOutcomeFill(damageSave, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
      "rolledDice",
    );
    const damaged = resolveBattleSubject({
      state: afterTargetTurn.state,
      subject: damageAct.subject,
      fills: [
        damageTargetFill,
        savingThrowOutcomeFill(damageSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(damage, [[4]]),
      ],
    });
    expect(damaged).toMatchObject({ tag: "resolved" });
    if (damaged.tag !== "resolved") {
      throw new Error("Expected Sacred Flame damage to resolve.");
    }
    expect(
      withDerivedConditions(damaged.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ charmed: true }),
      activeEffects: expect.not.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: spellProcedureRef(act),
        }),
      ]),
    });
  });
  test("charm person scales target count by slot level", () => {
    const spell = spellRecord(charmPersonUnitId);
    const secondHumanoidId = combatantId(
      "unit-profile-charm-person-humanoid-2",
    );
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      statBlockTargets: [
        {
          combatantId: secondHumanoidId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 9,
        },
      ],
    });
    const act = spellAct({
      session: state,
      spellId: charmPersonUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");

    expect(targetHole).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 2 }),
    );
    expect(targetHole.choices).toEqual(
      expect.arrayContaining([spellTargetId, secondHumanoidId]),
    );
  });
  test("charm monster charms any creature for an hour, one more for each slot level above 4", () => {
    const beastId = combatantId("unit-profile-charm-monster-beast");
    const dragonId = combatantId("unit-profile-charm-monster-dragon");
    const session = spellBattle({
      preparedSpells: [spellRecord(charmMonsterUnitId)],
      spellSlots: [
        { spellLevel: 4, count: 1 },
        { spellLevel: 5, count: 1 },
      ],
      statBlockTargets: [
        {
          combatantId: beastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 9,
        },
        {
          combatantId: dragonId,
          statBlock: statBlockWithCreatureType("dragon"),
          initiative: 8,
        },
      ],
    });
    expect(
      requireHole(
        spellAct({ session, spellId: charmMonsterUnitId, slotLevel: 4 })
          .initialHoles,
        "spellTargetList",
      ),
    ).toMatchObject({ minTargets: 1, maxTargets: 1 });

    const act = spellAct({
      session,
      spellId: charmMonsterUnitId,
      slotLevel: 5,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    expect(targetHole).toMatchObject({ minTargets: 1, maxTargets: 2 });
    expect(targetHole.choices).toEqual(
      expect.arrayContaining([spellTargetId, beastId, dragonId]),
    );

    const hostility = (
      targetId: typeof dragonId,
      targetIsHostileToCaster: boolean,
    ) => ({
      kind: "spellTargetIsHostileToCaster" as const,
      casterId: spellCasterId,
      targetId,
      sourceProcedureRef: spellProcedureRef(act),
      targetIsHostileToCaster,
    });
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      charmMonsterUnitId,
      [spellTargetId, dragonId],
      [hostility(spellTargetId, false), hostility(dragonId, true)],
    );
    const resolve = (
      ...fills: Parameters<typeof resolveBattleSubject>[0]["fills"]
    ) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, ...fills],
      });
    const saveHole = requireResultHole(resolve(), "savingThrowOutcome");
    expect(saveHole).toMatchObject({
      ability: "wis",
      targetRollModes: [{ targetId: dragonId, rollMode: "advantage" }],
    });
    const charmed = resolve(
      savingThrowOutcomeFill(saveHole, [
        { targetId: spellTargetId, succeeded: true, withoutRoll: true },
        { targetId: dragonId, succeeded: false, withoutRoll: true },
      ]),
    );
    if (charmed.tag !== "resolved") {
      throw new Error("Expected Charm Monster to resolve.");
    }

    expect(
      requireCombatant(charmed.state, spellTargetId).activeEffects,
    ).toEqual([]);
    expect(requireCombatant(charmed.state, dragonId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "condition",
        sourceCombatantId: spellCasterId,
        conditions: ["charmed"],
        end: {
          kind: "escape",
          escape: { kind: "targetDamagedByCasterOrAlly" },
        },
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
      }),
    ]);
    expect(
      requireCombatant(charmed.state, spellCasterId).concentration,
    ).toBeNull();
  });
  test.each([true, false])(
    "charm monster ends when the caster's ally damages the target: %s",
    (sourceIsAlly) => {
      const dragonId = combatantId("unit-profile-charm-monster-damaged");
      const allyId = combatantId("unit-profile-charm-monster-ally");
      const session = spellBattle({
        preparedSpells: [spellRecord(charmMonsterUnitId)],
        spellSlots: [{ spellLevel: 4, count: 1 }],
        statBlockTargets: [
          {
            combatantId: dragonId,
            statBlock: statBlockWithCreatureType("dragon"),
            initiative: 9,
          },
          {
            combatantId: allyId,
            statBlock: statBlockWithCreatureType("humanoid"),
            initiative: 8,
          },
        ],
      });
      const act = spellAct({
        session,
        spellId: charmMonsterUnitId,
        slotLevel: 4,
      });
      const targetFill = spellTargetListFill(
        requireHole(act.initialHoles, "spellTargetList"),
        spellCasterId,
        charmMonsterUnitId,
        [dragonId],
      );
      const saveHole = requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [targetFill],
        }),
        "savingThrowOutcome",
      );
      const charmed = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          targetFill,
          savingThrowOutcomeFill(saveHole, [
            { targetId: dragonId, succeeded: false, withoutRoll: true },
          ]),
        ],
      });
      if (charmed.tag !== "resolved") {
        throw new Error("Expected Charm Monster to resolve.");
      }
      const damaged = applyPreparedSlotSpellDamage(
        charmed.state,
        dragonId,
        { damageAmount: 4, damageTypes: ["slashing"] },
        {
          saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
          damageSourceId: allyId,
          spatialFacts: [],
          relationshipDecisions: [
            {
              kind: "targetDamagedByCasterOrAlly",
              targetId: dragonId,
              effectSourceId: spellCasterId,
              sourceIsAlly,
            },
          ],
        },
      );

      expect(
        optionalCombatantConditions(damaged.combatants.get(dragonId))
          ?.charmed === true,
      ).toBe(!sourceIsAlly);
    },
  );
});

function spellProcedureRef(act: ReturnType<typeof spellAct>) {
  const presentation = battleActSpellPresentation(act);
  if (presentation === undefined) {
    throw new Error("Expected admitted spell presentation.");
  }
  return presentation.procedureRef;
}

function spellConditionProcedureRef(
  state: BattleState,
  targetId: Parameters<typeof requireCombatant>[1],
  sourceCombatantId: Parameters<typeof requireCombatant>[1],
) {
  const effect = requireCombatant(state, targetId).activeEffects.find(
    (candidate) =>
      candidate.kind === "condition" &&
      candidate.sourceCombatantId === sourceCombatantId,
  );
  if (effect?.kind !== "condition") {
    throw new Error("Expected admitted spell-condition execution binding.");
  }
  return effect.sourceProcedureRef;
}
