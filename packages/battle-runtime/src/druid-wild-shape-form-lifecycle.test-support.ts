import { type ReducerRouteEvent } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  requireResolved,
  resolveBattleSubject,
  battleResolutionHolesForTest,
  attackRollFill,
  battleId,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  heavyArmorClassState,
  requireNeedsHoles,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleSessionRight,
  statBlockCatalog,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActs,
  activeDruidWildShapeEffect,
  activeDruidWildShapeForm,
  combatantD20AbilityModifier,
  combatantD20ProficiencyBonus,
  combatantHasActiveDruidWildShape,
  snapshotBattle,
  type BattleCreatureState,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleState,
  type CharacterBattleCreatureState,
} from "./index.ts";
import { BATTLE_WITHOUT_AURAS } from "./condition-ledger.test-support.ts";
import { movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { battleObjectId } from "./identity.ts";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleActSpellPresentation,
  battleActSpellSlotPresentation,
  battleActDruidWildShapePresentation,
} from "./battle-act-composition.ts";
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { deathSaveStateIsDead } from "@dnd/shared-algebras/death-saves-algebra";
import { type StatBlockRecord } from "@dnd/surface/surface/types";

export const ACTIVE_FORMS = ["trueForm", "ridingHorse", "cat"] as const;

export type ActiveForm = (typeof ACTIVE_FORMS)[number];

export const CREATURE_SIZES = ["tiny", "medium", "large"] as const;

export type CreatureSize = (typeof CREATURE_SIZES)[number];

export type LastResult =
  | "init"
  | "assumedRidingHorse"
  | "nextTurn"
  | "reusedCat"
  | "dismissed"
  | "incapacitated"
  | "dead";

export type DruidWildShapeFormLifecycleProjection = {
  readonly activeForm: ActiveForm;
  readonly bonusActionAvailable: boolean;
  readonly usesRemaining: number;
  readonly tempHp: number;
  readonly armorClass: number;
  readonly creatureSize: CreatureSize;
  readonly speedFeet: number;
  readonly shoveDc: number;
  readonly spellAvailable: boolean;
  readonly activeFormEffectCount: number;
  readonly mergedEquipmentCount: number;
  readonly druidAlive: boolean;
  readonly lastResult: LastResult;
};

export type DruidWildShapeFormLifecycleRuntimeState = {
  readonly battle: BattleRuntimeSession;
  readonly lastResult: LastResult;
};

export type AvailableBattleAct = ReturnType<typeof discoverBattleActs>[number];

export type DruidWildShapeAvailableAct = Omit<AvailableBattleAct, "subject"> & {
  readonly subject: Extract<
    AvailableBattleAct["subject"],
    { readonly tag: "druidWildShape" }
  >;
};

export type ActionSpellAvailableAct = Omit<AvailableBattleAct, "subject"> & {
  readonly subject: Extract<
    AvailableBattleAct["subject"],
    { readonly tag: "actionSpell" }
  >;
};

export const druidId = combatantId("wild-shape-form-lifecycle-mbt-druid");

export const opponentId = combatantId("wild-shape-form-lifecycle-mbt-opponent");

export const ratId = statBlockId("stat_block_rat");

export const ridingHorseId = statBlockId("stat_block_riding_horse");

export const lizardId = statBlockId("stat_block_lizard");

export const catId = statBlockId("stat_block_cat");

export function initialRuntimeState(): DruidWildShapeFormLifecycleRuntimeState {
  return {
    battle: startBattleSessionRight({
      battleId: battleId("druid-wild-shape-form-lifecycle-mbt"),
      combatants: [
        characterSeed({
          combatantId: druidId,
          displayName: "Druid",
          initiative: 20,
          classLevels: [{ className: "druid", level: 2 }],
          currentHp: 1,
          maxHp: 1,
          resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
          druidWildShapeAvailableForms: druidWildShapeAvailableForms(),
          armorClass: heavyArmorClassState(),
          selectedLoadout: {
            armor: {
              itemId: battleObjectId("armor:armor_chain_mail"),
              unitId: parseSharedUnitId("armor_chain_mail"),
            },
            weapon: {
              itemId: battleObjectId("main:weapon_quarterstaff"),
              unitId: parseSharedUnitId("weapon_quarterstaff"),
              grip: "one_handed",
            },
          },
          spellcasting: {
            ...wizardSpellcasting({
              cantrips: [spellRecord("produce_flame")],
              preparedSpells: [spellRecord("cure_wounds")],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "druid",
              abilityModifier: 3,
            },
          },
        }),
        characterSeed({
          combatantId: opponentId,
          displayName: "Control Caster",
          initiative: 10,
          spellcasting: {
            ...wizardSpellcasting({
              cantrips: [spellRecord("fire_bolt")],
              preparedSpells: [spellRecord("hypnotic_pattern")],
              spellSlots: [{ spellLevel: 3, count: 1 }],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "wizard",
              abilityModifier: 3,
            },
          },
        }),
      ],
    }),
    lastResult: "init",
  };
}

export function assumeRidingHorse(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleRuntimeState {
  return resolveWildShapeSubject(state, ridingHorseId, "assumedRidingHorse");
}

export function reuseAsCat(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleRuntimeState {
  return resolveWildShapeSubject(state, catId, "reusedCat");
}

export function dismissForm(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleRuntimeState {
  const replay = dismissFormWithRoute(state);
  return replay.state;
}

export function beginNextTurn(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleRuntimeState {
  return {
    battle: battleRuntimeSessionForTest({
      ...state.battle,
      state: {
        ...state.battle.state,
        currentTurnResources: {
          ...state.battle.state.currentTurnResources,
          currentHasBonusAction: true,
        },
      },
    }),
    lastResult: "nextTurn",
  };
}

export function applyIncapacitatedReversion(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleRuntimeState {
  return resolveIncapacitatedReversionWithRoute(state).state;
}

export function applyDeathReversion(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleRuntimeState {
  return resolveDeathReversionWithRoute(state).state;
}

export function resolveWildShapeSubject(
  state: DruidWildShapeFormLifecycleRuntimeState,
  formStatBlockId: string,
  lastResult: Extract<LastResult, "assumedRidingHorse" | "reusedCat">,
): DruidWildShapeFormLifecycleRuntimeState {
  const replay = resolveWildShapeSubjectWithRoute(
    state,
    formStatBlockId,
    lastResult,
  );
  return { battle: replay.state.battle, lastResult: replay.state.lastResult };
}

export function resolveWildShapeSubjectWithRoute(
  state: DruidWildShapeFormLifecycleRuntimeState,
  formStatBlockId: string,
  lastResult: Extract<LastResult, "assumedRidingHorse" | "reusedCat">,
): {
  readonly state: DruidWildShapeFormLifecycleRuntimeState;
  readonly routeEvents: readonly ReducerRouteEvent[];
} {
  const act = wildShapeAct(state.battle, {
    action: "assumeForm",
    formStatBlockId,
  });
  const initial = requireNeedsHoles(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [],
    }),
  );
  const equipmentDispositionHole = battleResolutionHolesForTest(initial).find(
    (hole) => hole.kind === "wildShapeEquipmentDisposition",
  );
  if (equipmentDispositionHole === undefined) {
    throw new Error("Expected Druid Wild Shape equipment disposition hole.");
  }
  const allMergedFill: BattleFill = {
    kind: "wildShapeEquipmentDisposition",
    holeId: equipmentDispositionHole.holeId,
    value: {
      formLimbs: { kind: "canHandleObjects" },
      choices: equipmentDispositionHole.candidates.map((item) => ({
        item,
        disposition: "merges" as const,
      })),
    },
  };
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [allMergedFill],
    }),
  );
  return {
    state: {
      battle: battleRuntimeSessionForTest({
        ...state.battle,
        state: resolved.state,
      }),
      lastResult,
    },
    routeEvents: [...(act.routeEvents ?? []), ...(resolved.routeEvents ?? [])],
  };
}

export function dismissFormWithRoute(
  state: DruidWildShapeFormLifecycleRuntimeState,
): {
  readonly state: DruidWildShapeFormLifecycleRuntimeState;
  readonly routeEvents: readonly ReducerRouteEvent[];
} {
  const act = wildShapeAct(state.battle, { action: "dismiss" });
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: act.subject,
      fills: [],
    }),
  );
  return {
    state: {
      battle: battleRuntimeSessionForTest({
        ...state.battle,
        state: resolved.state,
      }),
      lastResult: "dismissed",
    },
    routeEvents: [...(act.routeEvents ?? []), ...(resolved.routeEvents ?? [])],
  };
}

export function resolveIncapacitatedReversionWithRoute(
  state: DruidWildShapeFormLifecycleRuntimeState,
): {
  readonly state: DruidWildShapeFormLifecycleRuntimeState;
  readonly routeEvents: readonly ReducerRouteEvent[];
  readonly terminalRouteEvents: readonly ReducerRouteEvent[];
} {
  const opponentTurn = endDruidTurnWithRoute(state);
  const act = actionSpellAct(opponentTurn.state.battle, "hypnotic_pattern", {
    tag: "spellSlot",
    slotLevel: 3,
  });
  const savingThrow = requireBattleHole(act.initialHoles, "savingThrowOutcome");
  const resolved = requireResolved(
    resolveBattleSubject({
      state: opponentTurn.state.battle.state,
      subject: act.subject,
      fills: [saveGatedAreaControlSavingThrowOutcomeFill(savingThrow)],
    }),
  );
  return {
    state: {
      battle: battleRuntimeSessionForTest({
        ...opponentTurn.state.battle,
        state: resolved.state,
      }),
      lastResult: "incapacitated",
    },
    terminalRouteEvents: resolved.routeEvents ?? [],
    routeEvents: [
      ...opponentTurn.routeEvents,
      ...(act.routeEvents ?? []),
      ...(resolved.routeEvents ?? []),
    ],
  };
}

export function resolveDeathReversionWithRoute(
  state: DruidWildShapeFormLifecycleRuntimeState,
): {
  readonly state: DruidWildShapeFormLifecycleRuntimeState;
  readonly routeEvents: readonly ReducerRouteEvent[];
  readonly terminalRouteEvents: readonly ReducerRouteEvent[];
} {
  const opponentTurn = endDruidTurnWithRoute(state);
  const act = actionSpellAct(opponentTurn.state.battle, "fire_bolt", {
    tag: "cantrip",
  });
  const target = requireBattleHole(act.initialHoles, "targetChoice");
  const targetChoice = targetFill(target, druidId, [
    {
      kind: "spellTarget",
      casterId: opponentId,
      targetId: druidId,
      sourceProcedureRef: act.subject.procedureRef,
      distanceFeet: movementFeet(20),
    },
  ]);
  const needsAttack = requireNeedsHoles(
    resolveBattleSubject({
      state: opponentTurn.state.battle.state,
      subject: act.subject,
      fills: [targetChoice],
    }),
  );
  const attack = requireBattleHole(
    battleResolutionHolesForTest(needsAttack),
    "attackRoll",
  );
  const attackRoll = attackRollFill(attack, {
    total: 20,
    naturalD20: 15,
  });
  const needsDamage = requireNeedsHoles(
    resolveBattleSubject({
      state: opponentTurn.state.battle.state,
      subject: act.subject,
      fills: [targetChoice, attackRoll],
    }),
  );
  const damage = requireBattleHole(
    battleResolutionHolesForTest(needsDamage),
    "rolledDice",
  );
  const result = resolveBattleSubject({
    state: opponentTurn.state.battle.state,
    subject: act.subject,
    fills: [targetChoice, attackRoll, damageRollFillWithGroups(damage, [[10]])],
  });
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected Fire Bolt death reversion to resolve, got ${result.tag}.`,
    );
  }
  const resolved = result;
  return {
    state: {
      battle: battleRuntimeSessionForTest({
        ...opponentTurn.state.battle,
        state: resolved.state,
      }),
      lastResult: "dead",
    },
    terminalRouteEvents: resolved.routeEvents ?? [],
    routeEvents: [
      ...opponentTurn.routeEvents,
      ...(act.routeEvents ?? []),
      ...(needsAttack.routeEvents ?? []),
      ...(needsDamage.routeEvents ?? []),
      ...(resolved.routeEvents ?? []),
    ],
  };
}

export function endDruidTurnWithRoute(
  state: DruidWildShapeFormLifecycleRuntimeState,
): {
  readonly state: DruidWildShapeFormLifecycleRuntimeState;
  readonly routeEvents: readonly ReducerRouteEvent[];
} {
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: {
        tag: "runtimeCommand",
        actorId: druidId,
        command: "endTurn",
      },
      fills: [],
    }),
  );
  return {
    state: {
      battle: battleRuntimeSessionForTest({
        ...state.battle,
        state: resolved.state,
      }),
      lastResult: state.lastResult,
    },
    routeEvents: resolved.routeEvents ?? [],
  };
}

export function isActionSpellAvailableAct(
  act: AvailableBattleAct,
): act is ActionSpellAvailableAct {
  return act.subject.tag === "actionSpell";
}

export function actionSpellAct(
  session: BattleRuntimeSession,
  spellUnitId: string,
  invocation:
    | {
        readonly tag: "cantrip";
      }
    | {
        readonly tag: "spellSlot";
        readonly slotLevel: number;
      },
): ActionSpellAvailableAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is ActionSpellAvailableAct => {
      if (!isActionSpellAvailableAct(candidate)) {
        return false;
      }
      return (
        candidate.subject.actorId === opponentId &&
        battleActSpellPresentation(candidate)?.invocation.tag ===
          invocation.tag &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          spellUnitId &&
        (invocation.tag === "cantrip" ||
          (battleActSpellPresentation(candidate)?.invocation.tag ===
            "spellSlot" &&
            Number(
              battleActSpellSlotPresentation(candidate)?.invocation.slotLevel,
            ) === invocation.slotLevel))
      );
    },
  );
  if (act?.subject.tag !== "actionSpell") {
    throw new Error(`Expected ${spellUnitId} action spell act.`);
  }
  return act;
}

export function saveGatedAreaControlSavingThrowOutcomeFill(
  hole: BattleHole,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const baseFill = savingThrowOutcomeFill(hole, [
    { targetId: druidId, succeeded: false, withoutRoll: true },
  ]);
  if (hole.kind !== "savingThrowOutcome") {
    throw new Error("Expected Hypnotic Pattern saving throw outcome hole.");
  }
  return {
    ...baseFill,
    value: {
      area: {
        kind: "saveGatedAreaControlArea",
        originAnchorId: opponentId,
        affectedTargetIds: [druidId],
        cubeSideFeet: 30,
        affectedCreatureWitnesses: [
          {
            targetId: druidId,
            inCube: true,
            canSeePattern: true,
          },
        ],
      },
      outcomes: baseFill.value.outcomes,
    },
  };
}

export function requireBattleHole(
  holes: readonly BattleHole[],
  kind: BattleHole["kind"],
): BattleHole {
  const hole = holes.find((candidate) => candidate.kind === kind);
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

export function isDruidWildShapeAvailableAct(
  act: AvailableBattleAct,
): act is DruidWildShapeAvailableAct {
  return act.subject.tag === "druidWildShape";
}

export function wildShapeAct(
  session: BattleRuntimeSession,
  input:
    | {
        readonly action: "assumeForm";
        readonly formStatBlockId: string;
      }
    | { readonly action: "dismiss" },
): DruidWildShapeAvailableAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is DruidWildShapeAvailableAct => {
      if (!isDruidWildShapeAvailableAct(candidate)) {
        return false;
      }
      return (
        candidate.subject.action === input.action &&
        (input.action === "dismiss" ||
          (candidate.subject.action === "assumeForm" &&
            battleActDruidWildShapePresentation(candidate)?.formStatBlockId ===
              input.formStatBlockId))
      );
    },
  );
  if (act?.subject.tag !== "druidWildShape") {
    throw new Error("Expected Druid Wild Shape act.");
  }
  return act;
}

export function druidWildShapeFormProjection(
  state: DruidWildShapeFormLifecycleRuntimeState,
): DruidWildShapeFormLifecycleProjection {
  const druid = requireCharacter(state.battle.state, druidId);
  const snapshot = snapshotCreature(
    snapshotBattle(state.battle.state),
    druidId,
  );
  const form = activeDruidWildShapeForm(BATTLE_WITHOUT_AURAS, druid);
  const mergedEquipmentCount =
    activeDruidWildShapeEffect(
      BATTLE_WITHOUT_AURAS,
      druid,
    )?.equipmentDisposition.filter(
      (disposition) => disposition.disposition === "merges",
    ).length ?? 0;
  const activeFormEffectCount = combatantHasActiveDruidWildShape(
    BATTLE_WITHOUT_AURAS,
    druid,
  )
    ? druid.activeEffects.filter(
        (effect) => effect.kind === "druidWildShapeForm",
      ).length
    : 0;
  const spellAvailable = discoverBattleActs(state.battle).some(
    (act) => act.subject.tag === "actionSpell",
  );
  const projection = {
    activeForm: activeFormFromStatBlock(form),
    bonusActionAvailable: canSpendBonusAction(
      state.battle.state.currentTurnResources,
    ),
    usesRemaining: druidWildShapeUsesRemaining(state.battle),
    tempHp: Number(druid.tempHp),
    armorClass: Number(snapshot.armorClass),
    creatureSize: literalField(snapshot.size, CREATURE_SIZES),
    speedFeet: Number(snapshot.movement.speedFeet),
    shoveDc:
      8 +
      Number(combatantD20AbilityModifier(BATTLE_WITHOUT_AURAS, druid, "str")) +
      Number(combatantD20ProficiencyBonus(druid)),
    spellAvailable,
    activeFormEffectCount,
    mergedEquipmentCount,
    druidAlive: druidIsAlive(druid),
    lastResult: state.lastResult,
  } satisfies DruidWildShapeFormLifecycleProjection;

  return projection;
}

export function druidIsAlive(druid: CharacterBattleCreatureState): boolean {
  return (
    Number(druid.hp) > 0 &&
    (druid.zeroHpLifecycle.policy !== "usesDeathSavingThrows" ||
      !deathSaveStateIsDead(druid.zeroHpLifecycle.deathSaves))
  );
}

export function activeFormFromStatBlock(
  form: ReturnType<typeof activeDruidWildShapeForm>,
): ActiveForm {
  if (form === null) return "trueForm";
  if (form.id === ridingHorseId) return "ridingHorse";
  if (form.id === catId) return "cat";
  throw new Error(`Unexpected Druid Wild Shape form ${form.id}.`);
}

export function druidWildShapeAvailableForms(): readonly StatBlockRecord[] {
  return [
    assertStatBlockForTest(statBlockCatalog, ratId),
    assertStatBlockForTest(statBlockCatalog, ridingHorseId),
    assertStatBlockForTest(statBlockCatalog, lizardId),
    assertStatBlockForTest(statBlockCatalog, catId),
  ];
}

export function requireCharacter(
  state: BattleState,
  combatantId: typeof druidId,
): CharacterBattleCreatureState {
  const combatant = state.combatants.get(combatantId);
  if (!isCharacterBattleCreatureState(combatant)) {
    throw new Error("Expected Druid character combatant.");
  }
  return combatant;
}

export function isCharacterBattleCreatureState(
  combatant: BattleCreatureState | undefined,
): combatant is CharacterBattleCreatureState {
  return combatant?.origin.kind === "character";
}

export function druidWildShapeUsesRemaining(
  session: BattleRuntimeSession,
): number {
  const resourcePoolRef = session.context.characters
    .get(druidId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === "druid_wild_shape",
    )?.resourcePoolRef;
  const druid = requireCharacter(session.state, druidId);
  const resource = druid.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Druid Wild Shape resource.");
  }
  return Number(resource.usesRemaining);
}

export function snapshotCreature(
  snapshot: ReturnType<typeof snapshotBattle>,
  combatantId: typeof druidId,
) {
  const creature = snapshot.combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  if (creature === undefined) {
    throw new Error("Expected Druid snapshot.");
  }
  return creature;
}

export function literalField<const T extends readonly string[]>(
  raw: unknown,
  values: T,
): T[number] {
  if (typeof raw === "string" && values.includes(raw)) {
    return raw;
  }
  throw new Error(`Unexpected literal value: ${String(raw)}.`);
}

export function routeSubjects(
  events: readonly ReducerRouteEvent[],
): readonly string[] {
  return events.flatMap((event) => ("subject" in event ? [event.subject] : []));
}

export function beginNextTurnWithRoute(
  state: DruidWildShapeFormLifecycleRuntimeState,
): {
  readonly state: DruidWildShapeFormLifecycleRuntimeState;
  readonly routeEvents: readonly ReducerRouteEvent[];
} {
  const opponentTurn = requireResolved(
    resolveBattleSubject({
      state: state.battle.state,
      subject: {
        tag: "runtimeCommand",
        actorId: druidId,
        command: "endTurn",
      },
      fills: [],
    }),
  );
  const druidTurn = requireResolved(
    resolveBattleSubject({
      state: opponentTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: opponentId,
        command: "endTurn",
      },
      fills: [],
    }),
  );
  return {
    state: {
      battle: battleRuntimeSessionForTest({
        ...state.battle,
        state: druidTurn.state,
      }),
      lastResult: "nextTurn",
    },
    routeEvents: [
      ...(opponentTurn.routeEvents ?? []),
      ...(druidTurn.routeEvents ?? []),
    ],
  };
}
