import {
  admitCharacterSpellInvocationBindings,
  characterRetainedSpellProcedureExecution,
} from "./character-execution-admission.ts";
import { battleProcedureExecutionRefBelongsToScope } from "./identity.ts";
import { optionalProperty } from "./optional-property.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import {
  movementFeet,
  proficiencyBonus,
  type ProficiencyBonus,
} from "@dnd/shared/types";
import type {
  ClassName,
  SpellRecord,
  StatBlockRecord,
  WeaponProficiency,
} from "@dnd/surface/surface/types";
import { Result } from "effect";
import { expect } from "vitest";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  battleId,
  battleFrontierInterruptDecisionForState,
  cantripSpellInvocationRef,
  endTurn,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellSlotInvocationRef,
  startBattle,
  type CharacterBattleCombatantInit,
  type BattleResolutionResult,
  type BattleState,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import {
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  resolveReadySpellForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  animalFriendshipUnitId,
  rayOfFrostUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireHole,
  requireResultHole,
  statBlockCreature,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  singleSpellcastingSourceClassName,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";

export function spellBattle(input: {
  readonly casterId?: CombatantId;
  readonly casterSpellcastingSourceClassName?: ClassName;
  readonly cantrips?: readonly SpellRecord[];
  readonly preparedSpells?: readonly SpellRecord[];
  /** The caster's spells from other sources than the class (a feat's). */
  readonly casterSpellAccesses?: NonNullable<
    Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["spellcasting"]
  >["spellAccesses"];
  /** The Stat Blocks whose forms the caster's spells can give. */
  readonly casterShapeShiftStatBlocks?: readonly StatBlockRecord[];
  readonly casterFeaturePreparedSpells?: NonNullable<
    Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["spellcasting"]
  >["featurePreparedSpells"];
  /** The Stat Blocks of the creatures the caster's spells make. */
  readonly casterSummonableStatBlocks?: readonly StatBlockRecord[];
  readonly attack?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly offHandAttack?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["offHandAttack"];
  readonly selectedLoadout?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["selectedLoadout"];
  readonly spellSlots?: readonly {
    readonly spellLevel: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    readonly count: number;
  }[];
  readonly extraTargetIds?: readonly CombatantId[];
  readonly extraTargetSpellcasting?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["spellcasting"];
  readonly extraTargetAttack?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly extraTargetHp?: number;
  readonly extraTargetMaxHp?: number;
  readonly targetHp?: number;
  readonly casterHp?: number;
  readonly casterMaxHp?: number;
  readonly casterConditions?: Parameters<
    typeof characterCreature
  >[0]["conditions"];
  readonly targetConditions?: Parameters<
    typeof characterCreature
  >[0]["conditions"];
  readonly targetMaxHp?: number;
  readonly targetStatBlock?: StatBlockRecord;
  readonly targetAttack?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly targetSelectedLoadout?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["selectedLoadout"];
  readonly targetArmorClass?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["armorClass"];
  readonly targetResources?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["resources"];
  readonly targetUnitRefs?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"];
  readonly targetUnitFeatures?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["unitFeatures"];
  readonly targetClassLevels?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["classLevels"];
  readonly targetSpellcasting?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["spellcasting"];
  readonly targetPreparedSpells?: readonly SpellRecord[];
  readonly casterHeroicInspiration?: Parameters<
    typeof characterCreature
  >[0]["heroicInspiration"];
  readonly targetHeroicInspiration?: Parameters<
    typeof characterCreature
  >[0]["heroicInspiration"];
  readonly extraTargetHeroicInspiration?: Parameters<
    typeof characterCreature
  >[0]["heroicInspiration"];
  readonly casterClassLevels?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["classLevels"];
  readonly casterD20Statistics?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["d20Statistics"];
  readonly casterUnitRefs?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"];
  readonly casterInvocationFeatures?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["invocationFeatures"];
  readonly casterWeaponMasteries?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["weaponMasteries"];
  readonly casterUnitFeatures?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["unitFeatures"];
  readonly casterResources?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["resources"];
  readonly casterMetamagic?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["metamagic"];
  readonly casterProficiencyBonus?: ProficiencyBonus;
  readonly casterWeaponProficiencies?: readonly WeaponProficiency[];
  readonly casterAmmunitionStocks?: Parameters<
    typeof characterCreature
  >[0]["ammunitionStocks"];
  readonly statBlockTargets?: readonly {
    readonly combatantId: CombatantId;
    readonly statBlock: StatBlockRecord;
    readonly initiative: number;
  }[];
}): BattleRuntimeSession {
  const casterId = input.casterId ?? spellCasterId;
  const casterClassLevels = input.casterClassLevels ?? [
    { className: "wizard", level: 1 },
  ];
  const result = startBattle({
    battleId: battleId("unit-profile-spell-admission"),
    combatants: [
      characterCreature({
        combatantId: casterId,
        displayName: "Spellcaster",
        initiative: 20,
        ...optionalProperty("currentHp", input.casterHp),
        ...optionalProperty("maxHp", input.casterMaxHp),
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className:
              input.casterSpellcastingSourceClassName ??
              singleSpellcastingSourceClassName(casterClassLevels),
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: input.casterProficiencyBonus ?? proficiencyBonus(2),
          canCastSpells: true,
          cantrips: input.cantrips ?? [],
          preparedSpells: input.preparedSpells ?? [],
          featurePreparedSpells: input.casterFeaturePreparedSpells ?? [],
          spellAccesses: input.casterSpellAccesses ?? [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: input.spellSlots ?? [{ spellLevel: 1, count: 2 }],
          ...optionalProperty(
            "summonableStatBlocks",
            input.casterSummonableStatBlocks,
          ),
          ...optionalProperty(
            "shapeShiftStatBlocks",
            input.casterShapeShiftStatBlocks,
          ),
        },
        ...optionalProperty("conditions", input.casterConditions),
        ...optionalProperty("attack", input.attack),
        ...optionalProperty("offHandAttack", input.offHandAttack),
        ...optionalProperty("selectedLoadout", input.selectedLoadout),
        classLevels: casterClassLevels,
        ...optionalProperty("d20Statistics", input.casterD20Statistics),
        ...optionalProperty(
          "weaponProficiencies",
          input.casterWeaponProficiencies,
        ),
        ...optionalProperty("ammunitionStocks", input.casterAmmunitionStocks),
        ...optionalProperty("characterUnitRefs", input.casterUnitRefs),
        ...optionalProperty(
          "invocationFeatures",
          input.casterInvocationFeatures,
        ),
        ...optionalProperty("weaponMasteries", input.casterWeaponMasteries),
        ...optionalProperty("unitFeatures", input.casterUnitFeatures),
        ...optionalProperty("resources", input.casterResources),
        ...optionalProperty("metamagic", input.casterMetamagic),
        ...optionalProperty("heroicInspiration", input.casterHeroicInspiration),
      }),
      ...(input.targetStatBlock === undefined
        ? [
            characterCreature({
              combatantId: spellTargetId,
              displayName: "Target",
              initiative: 10,
              ...optionalProperty("attack", input.targetAttack),
              ...optionalProperty(
                "selectedLoadout",
                input.targetSelectedLoadout,
              ),
              ...optionalProperty("armorClass", input.targetArmorClass),
              ...optionalProperty("conditions", input.targetConditions),
              ...optionalProperty("currentHp", input.targetHp),
              ...optionalProperty("maxHp", input.targetMaxHp),
              ...optionalProperty("resources", input.targetResources),
              ...optionalProperty("characterUnitRefs", input.targetUnitRefs),
              ...optionalProperty("unitFeatures", input.targetUnitFeatures),
              ...optionalProperty("classLevels", input.targetClassLevels),
              ...optionalProperty(
                "heroicInspiration",
                input.targetHeroicInspiration,
              ),
              ...(input.targetSpellcasting === undefined &&
              input.targetPreparedSpells === undefined
                ? {}
                : {
                    spellcasting: input.targetSpellcasting ?? {
                      spellcastingSource: {
                        tag: "classSpellcasting",
                        className: "wizard",
                        abilityModifier: abilityModifier(3),
                      },
                      proficiencyBonus: proficiencyBonus(2),
                      canCastSpells: true,
                      cantrips: [],
                      preparedSpells: input.targetPreparedSpells ?? [],
                      featurePreparedSpells: [],
                      spellAccesses: [],
                      spellbookRitualSpellAccesses: [],
                      invocationSpellAccesses: [],
                      spellSlots: [{ spellLevel: 1, count: 1 }],
                    },
                  }),
            }),
          ]
        : [
            statBlockCreature({
              combatantId: spellTargetId,
              statBlock: input.targetStatBlock,
              initiative: 10,
            }),
          ]),
      ...(input.extraTargetIds ?? []).map((combatantId, index) =>
        characterCreature({
          combatantId,
          displayName: `Target ${index + 2}`,
          initiative: 9 - index,
          ...optionalProperty("attack", input.extraTargetAttack),
          ...optionalProperty("currentHp", input.extraTargetHp),
          ...optionalProperty("maxHp", input.extraTargetMaxHp),
          ...optionalProperty("spellcasting", input.extraTargetSpellcasting),
          ...optionalProperty(
            "heroicInspiration",
            input.extraTargetHeroicInspiration,
          ),
        }),
      ),
      ...(input.statBlockTargets ?? []).map((target) =>
        statBlockCreature({
          combatantId: target.combatantId,
          statBlock: target.statBlock,
          initiative: target.initiative,
        }),
      ),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  expect(Result.isSuccess(result)).toBe(true);
  return result.success;
}

type SpellBattleWithTargetRayOfFrostInput = Omit<
  Parameters<typeof spellBattle>[0],
  "targetId" | "targetSpellcasting"
>;

export function spellBattleWithTargetRayOfFrost(
  input: SpellBattleWithTargetRayOfFrostInput = {},
): BattleRuntimeSession {
  const rayOfFrost = spellRecord(rayOfFrostUnitId);
  return spellBattle({
    ...input,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [rayOfFrost],
      preparedSpells: [],
    }),
  });
}

/** What the target's Readied Ray of Frost waits for. */
type ReadyTargetRayOfFrostTrigger = Parameters<
  typeof resolveReadySpellForTest
>[0]["trigger"];

export function readyTargetRayOfFrost(
  session: BattleRuntimeSession,
  trigger: ReadyTargetRayOfFrostTrigger = "saveFailed",
): BattleRuntimeSession {
  const readied = resolveReadySpellForTest({
    state: session.state,
    actorId: spellTargetId,
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      spellTargetId,
      cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
    ),
    trigger,
  });
  if (readied.tag !== "resolved") {
    throw new Error("Expected target to Ready Ray of Frost.");
  }
  if (readied.state.readiedSpells.get(spellTargetId) === undefined) {
    throw new Error("Expected target to hold the readied Ray of Frost.");
  }
  return battleRuntimeSessionForTest({ ...session, state: readied.state });
}

export function endCasterTurnAndReadyTargetRayOfFrost(input: {
  readonly session: BattleRuntimeSession;
  readonly casterId: Parameters<typeof endTurn>[0]["actorId"];
  readonly trigger?: ReadyTargetRayOfFrostTrigger;
}): BattleRuntimeSession {
  const targetTurn = endTurn({
    state: input.session.state,
    actorId: input.casterId,
  });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected caster End Turn before Ready setup.");
  }
  return readyTargetRayOfFrost(
    battleRuntimeSessionForTest({
      ...input.session,
      state: targetTurn.state,
    }),
    input.trigger,
  );
}

export function spellBattleWithTargetReadiedRay(
  input: SpellBattleWithTargetRayOfFrostInput = {},
  trigger?: ReadyTargetRayOfFrostTrigger,
): BattleRuntimeSession {
  const session = spellBattleWithTargetRayOfFrost(input);
  const casterId = input.casterId ?? spellCasterId;
  const readied = endCasterTurnAndReadyTargetRayOfFrost({
    session,
    casterId,
    ...(trigger === undefined ? {} : { trigger }),
  });
  const afterTargetTurn = endTurn({
    state: readied.state,
    actorId: spellTargetId,
  });
  if (afterTargetTurn.tag !== "resolved") {
    throw new Error("Expected target End Turn after Ready setup.");
  }
  return battleRuntimeSessionForTest({
    ...session,
    state: afterTargetTurn.state,
  });
}

export function declineTargetReadiedSpellAfterFailedSave(
  result: BattleResolutionResult,
  responderId: CombatantId = spellTargetId,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "needsHoles") {
    throw new Error("Expected a failed-save Reaction window.");
  }
  const pendingInterrupt = battleFrontierInterruptDecisionForState(
    result.state,
  );
  if (
    pendingInterrupt === null ||
    pendingInterrupt.trigger !== "saveFailed" ||
    pendingInterrupt.decisionHole.trigger !== "saveFailed"
  ) {
    throw new Error("Expected a saveFailed interrupt decision.");
  }
  const ownsReadiedSpell = pendingInterrupt.choices.some(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "releaseReadiedSpell" &&
      choice.subject.readiedSpellCasterId === responderId,
  );
  if (!ownsReadiedSpell) {
    throw new Error("Expected the target to own the readied-spell Reaction.");
  }
  const declined = resolveBattleInterrupt({
    state: result.state,
    fill: interruptDecisionFill(pendingInterrupt.decisionHole, {
      kind: "decline",
      responderId,
    }),
  });
  if (declined.tag !== "resolved") {
    throw new Error("Expected the failed-save Reaction decline to resume.");
  }
  if (battleFrontierInterruptDecisionForState(declined.state) !== null) {
    throw new Error("Expected the resumed spell to clear the Reaction window.");
  }
  return declined;
}

export function resolvedAnimalFriendshipState(
  beastId: CombatantId,
  additionalStatBlockTargets: NonNullable<
    Parameters<typeof spellBattle>[0]["statBlockTargets"]
  >,
  sourceCasterId: CombatantId = spellCasterId,
): BattleState {
  const spell = spellRecord(animalFriendshipUnitId);
  const session = spellBattle({
    casterId: sourceCasterId,
    preparedSpells: [spell],
    statBlockTargets: [
      {
        combatantId: beastId,
        statBlock: statBlockWithCreatureType("beast"),
        initiative: 9,
      },
      ...additionalStatBlockTargets,
    ],
  });
  const state = session.state;
  const act = spellAct({ session, spellId: animalFriendshipUnitId });
  const targetHole = requireHole(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(
    targetHole,
    sourceCasterId,
    animalFriendshipUnitId,
    [beastId],
  );
  const saveHole = requireResultHole(
    resolveBattleSubject({ state, subject: act.subject, fills: [targetFill] }),
    "savingThrowOutcome",
  );
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill,
      savingThrowOutcomeFill(saveHole, [
        { targetId: beastId, succeeded: false },
      ]),
    ],
  });
  expect(resolved).toMatchObject({ tag: "resolved" });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Animal Friendship to resolve.");
  }
  return resolved.state;
}

/** The target's spellcasting: a wizard with Counterspell and its slot. */
export function counterspellTargetSpellcasting() {
  return {
    spellcastingSource: {
      tag: "classSpellcasting",
      className: "wizard",
      abilityModifier: abilityModifier(3),
    },
    proficiencyBonus: proficiencyBonus(2),
    canCastSpells: true,
    cantrips: [],
    preparedSpells: [spellRecord("counterspell")],
    featurePreparedSpells: [],
    spellAccesses: [],
    spellbookRitualSpellAccesses: [],
    invocationSpellAccesses: [],
    spellSlots: [{ spellLevel: 3, count: 1 }],
  } satisfies Parameters<typeof spellBattle>[0]["targetSpellcasting"];
}

/**
 * The table's fact that the target sees the caster cast, for the target's
 * Counterspell ({@link counterspellTargetSpellcasting}).
 */
export function counterspellSeesCasterFact(
  state: ReturnType<typeof spellBattle>,
) {
  return {
    kind: "spellCasterWithinReactionRange",
    reactorId: spellTargetId,
    casterId: spellCasterId,
    sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
      battleRuntimeSessionForTest(state),
      spellTargetId,
      spellSlotInvocationRef(
        "counterspell",
        3,
        "spellCastInterruptionReaction",
      ),
    ),
    rangeFeet: movementFeet(60),
    reactorCanSeeCaster: true,
  } as const;
}

export function withRetainedSpellCastingForTest(
  state: BattleState,
  casterId: CombatantId,
  spell: SpellRecord,
  slotLevel: 1 | 2 | 3,
) {
  const caster = state.combatants.get(casterId);
  if (caster?.origin.kind !== "character")
    throw new Error("Expected character casting owner.");
  const donor = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    casterClassLevels: [{ className: "wizard", level: 5 }],
  });
  const source = donor.context.characters
    .get(spellCasterId)
    ?.spellPresentationSources.find(
      ({ invocation }) => invocation.spell.id === spell.id,
    );
  if (source === undefined)
    throw new Error("Expected admitted spell casting facts.");
  const { sourceProcedureRef: donorRef, ...invocation } = source.invocation;
  expect(donorRef).toBe(source.procedureRef);
  const previous = caster.origin.execution;
  const admitted = admitCharacterSpellInvocationBindings(
    { ...previous, procedureBindings: [] },
    [invocation],
  );
  const [binding] = admitted.execution.procedureBindings;
  if (binding?.procedure.kind !== "spellInvocation")
    throw new Error("Expected retained spell binding.");
  const execution = {
    ...admitted.execution,
    procedureBindings: [
      ...previous.procedureBindings,
      ...admitted.execution.procedureBindings,
    ],
  };
  expect(
    battleProcedureExecutionRefBelongsToScope(
      binding.procedureRef,
      execution.scopeRef,
    ),
  ).toBe(true);
  expect(
    characterRetainedSpellProcedureExecution(execution, binding.procedureRef),
  ).toEqual(binding.procedure.execution);
  return {
    sourceProcedureRef: binding.procedureRef,
    state: {
      ...state,
      combatants: new Map(state.combatants).set(casterId, {
        ...caster,
        origin: { ...caster.origin, execution },
      }),
    },
  };
}
