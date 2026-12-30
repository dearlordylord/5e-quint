// The Sanctuary battle shared by the identity table and the route replay.

import { expect } from "vitest";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
} from "./index.ts";

import { type ReducerRouteEvent } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  battleResolutionHolesForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  abilityModifier,
  attackBonus,
  Hp,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import type { SpellRecord } from "@dnd/surface/surface/types";
import {
  battleId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  startBattle,
  type AvailableBattleAct,
  type BattleActiveEffect,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleCreatureState,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import type { BattleActDiscoveryCandidate } from "./battle-state-execution.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  boundTargetingSaveInterdictionEffect,
  type BoundTargetingSaveInterdictionEffect,
} from "./battle-reducer/spell-modifier-binding.ts";
import {
  damageRollFillWithGroups,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  flamingSphereAreaFill,
  flamingSphereRamMovementFill,
  singleTargetSavingThrowOutcomeFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

export type BonusActionSpellCandidate = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

export type ActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

export type AttackAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<BattleSubject, { readonly tag: "action" }>;
};

export type FlamingSphereRamAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "movableZoneRam" }
  >;
};

export type NeedsHolesBattleResult = Extract<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
>;

export type ResolvedBattleResult = Extract<
  BattleResolutionResult,
  { readonly tag: "resolved" }
>;

export type SanctuaryWardEffect = BoundTargetingSaveInterdictionEffect;

export const sanctuaryUnitId = "sanctuary";

export const burningHandsUnitId = "burning_hands";

export const fireBoltUnitId = "fire_bolt";

export const persistentAreaSaveDamageUnitId = "flaming_sphere";

export const longstriderUnitId = "longstrider";

export type SanctuarySelectedIdentityActionSpellUnitId =
  | typeof burningHandsUnitId
  | typeof fireBoltUnitId
  | typeof persistentAreaSaveDamageUnitId
  | typeof longstriderUnitId;

export type SanctuarySelectedIdentitySpellUnitId =
  | typeof sanctuaryUnitId
  | SanctuarySelectedIdentityActionSpellUnitId;

export const casterId = combatantId("sanctuary-selected-identity-caster");

export const wardedId = combatantId("sanctuary-selected-identity-warded");

export const attackerId = combatantId("sanctuary-selected-identity-attacker");

export const replacementId = combatantId(
  "sanctuary-selected-identity-replacement",
);

export const initialWardedHp = 12;

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("Sanctuary selected identity Unit catalog must build.");
}

export const unitLibrary = unitCatalogResult.catalog;

export function srdSpellRecord(
  unitId: SanctuarySelectedIdentitySpellUnitId,
): SpellRecord {
  const unit = unitLibrary.requireUnit(unitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${unitId} to be a Spell.`);
  }
  return unit;
}

export function battleWithSanctuary(): BattleState {
  return battleSessionWithSanctuary().state;
}

export function battleSessionWithSanctuary(): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("sanctuary-selected-identity"),
    combatants: [
      characterCreature(casterId, "Caster", 20, {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "cleric",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [srdSpellRecord(fireBoltUnitId)],
        preparedSpells: [
          srdSpellRecord(sanctuaryUnitId),
          srdSpellRecord(burningHandsUnitId),
          srdSpellRecord(longstriderUnitId),
        ],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 1, count: 2 }],
      }),
      characterCreature(wardedId, "Warded", 15),
      characterCreature(attackerId, "Attacker", 10, {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [srdSpellRecord(persistentAreaSaveDamageUnitId)],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
      characterCreature(replacementId, "Replacement", 9),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function characterCreature(
  combatantIdValue: CombatantId,
  displayName: string,
  initiative: number,
  spellcasting?: Extract<
    CharacterBattleCreatureInit,
    { readonly kind: "character" }
  >["spellcasting"],
): BattleCreatureInit {
  const className =
    spellcasting?.spellcastingSource.tag === "classSpellcasting"
      ? spellcasting.spellcastingSource.className
      : "cleric";
  const highestSpellSlotLevel =
    spellcasting?.spellSlots.reduce(
      (highest, slot) => Math.max(highest, slot.spellLevel),
      0,
    ) ?? 0;
  return {
    combatantId: combatantIdValue,
    displayName,
    initiative: initiativeScore(initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${combatantIdValue}-character`),
      characterUnitRefs: [],
      classLevels: [{ className, level: highestSpellSlotLevel >= 2 ? 3 : 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(initialWardedHp),
      maxHp: Hp(initialWardedHp),
      tempHp: Hp(0),
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(2),
        damageAbilityModifier: abilityModifier(0),
      },
      ...(spellcasting === undefined ? {} : { spellcasting }),
    },
  };
}

export function castSanctuary(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const act = bonusActionSanctuaryAct(state);
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(
          requireHole(act.initialHoles, "spellTargetList"),
          casterId,
          sanctuaryUnitId,
          [targetId],
        ),
      ],
    }),
  );
  return resolved.state;
}

export function bonusActionSanctuaryAct(
  state: BattleState,
): BonusActionSpellCandidate {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is BonusActionSpellCandidate =>
      candidate.subject.tag === "bonusActionSpell",
  );
  if (act === undefined) {
    throw new Error("Expected Sanctuary Bonus Action spell act.");
  }
  return act;
}

export function actionSpellAct(
  session: BattleRuntimeSession,
  spellId: SanctuarySelectedIdentityActionSpellUnitId,
): ActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId === spellId,
  );
  if (act === undefined) {
    throw new Error(`Expected action spell act for ${spellId}.`);
  }
  return act;
}

export function attackAct(
  state: BattleState,
  targetId: CombatantId,
): AttackAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is AttackAct =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      requireHole(candidate.initialHoles, "targetChoice").choices.includes(
        targetId,
      ),
  );
  if (act === undefined) {
    throw new Error("Expected Attack act.");
  }
  return act;
}

export function wardedFlamingSphereRamState(): BattleState {
  const battle = battleSessionWithSanctuary();
  const afterFlamingSphere = castFlamingSphereAsAttacker(
    battleRuntimeSessionWithState(battle, advanceToAttacker(battle.state)),
  );
  const nextCasterTurn = advanceFromAttackerToCaster(afterFlamingSphere);
  return advanceToAttacker(castSanctuary(nextCasterTurn, attackerId));
}

export function castFlamingSphereAsAttacker(
  session: BattleRuntimeSession,
): BattleState {
  const act = actionSpellAct(session, persistentAreaSaveDamageUnitId);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        flamingSphereAreaFill(requireHole(act.initialHoles, "spellAreaChoice")),
      ],
    }),
  );
  return resolved.state;
}

export function resolveWardedFlamingSphereRamDamage(
  state: BattleState,
): ResolvedBattleResult {
  const act = persistentAreaSaveDamageRamAct(state, wardedId);
  const movementFill = flamingSphereRamMovementFill(
    requireHole(act.initialHoles, "movableZoneRamMovement"),
  );
  const saveFill = singleTargetSavingThrowOutcomeFill(
    requireHole(act.initialHoles, "savingThrowOutcome"),
    wardedId,
    true,
  );
  const needsDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [movementFill, saveFill],
  });
  const damage = requireResultHole(needsDamage, "rolledDice");
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        movementFill,
        saveFill,
        damageRollFillWithGroups(damage, [[1, 1]]),
      ],
    }),
  );
}

export function persistentAreaSaveDamageRamAct(
  state: BattleState,
  targetId: CombatantId,
): FlamingSphereRamAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is FlamingSphereRamAct =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "movableZoneRam" &&
      candidate.subject.targetId === targetId,
  );
  if (act === undefined) {
    throw new Error("Expected Flaming Sphere ram act.");
  }
  return act;
}

export function advanceToAttacker(state: BattleState): BattleState {
  return endTurnFor(endTurnFor(state, casterId), wardedId);
}

export function advanceFromAttackerToCaster(state: BattleState): BattleState {
  return endTurnFor(endTurnFor(state, attackerId), replacementId);
}

export function advanceRoundToCaster(state: BattleState): BattleState {
  return endTurnFor(
    endTurnFor(endTurnFor(endTurnFor(state, casterId), wardedId), attackerId),
    replacementId,
  );
}

export function endTurnFor(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      fills: [],
    }),
  );
  return resolved.state;
}

export function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        originAnchorId: casterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

export function sanctuaryOutcomeFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "targetingSaveInterdictionOutcome" }
  >,
  value: Extract<
    BattleFill,
    { readonly kind: "targetingSaveInterdictionOutcome" }
  >["value"],
): Extract<BattleFill, { readonly kind: "targetingSaveInterdictionOutcome" }> {
  return {
    kind: "targetingSaveInterdictionOutcome",
    holeId: hole.holeId,
    value,
  };
}

export function sanctuaryInterdictionHole(
  result: NeedsHolesBattleResult,
): Extract<BattleHole, { readonly kind: "targetingSaveInterdictionOutcome" }> {
  const hole = requireHole(
    battleResolutionHolesForTest(result),
    "targetingSaveInterdictionOutcome",
  );
  if (hole.ability !== "wis") {
    throw new Error(`Expected Sanctuary Wisdom save, got ${hole.ability}.`);
  }
  return hole;
}

export function requireHole<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

export function requireNeedsHoles(
  result: BattleResolutionResult,
  message: string,
): NeedsHolesBattleResult {
  if (result.tag !== "needsHoles") {
    throw new Error(`${message} Got ${result.tag}.`);
  }
  return result;
}

export function requireResolved(
  result: BattleResolutionResult,
): ResolvedBattleResult {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved result, got ${result.tag}.`);
  }
  return result;
}

export function progressedState(result: BattleResolutionResult): BattleState {
  if (result.tag === "needsHoles" || result.tag === "resolved") {
    return result.state;
  }
  throw new Error(`Expected resolution to progress, got ${result.tag}.`);
}

export function combatant(
  state: BattleState,
  combatantIdValue: CombatantId,
): BattleCreatureState {
  const found = state.combatants.get(combatantIdValue);
  if (found === undefined) {
    throw new Error(`Expected combatant ${combatantIdValue}.`);
  }
  return found;
}

export function sanctuaryWard(
  state: BattleState,
  combatantIdValue: CombatantId,
): SanctuaryWardEffect | undefined {
  const effect = combatant(state, combatantIdValue).activeEffects.find(
    (
      effect,
    ): effect is Extract<
      BattleActiveEffect,
      { readonly kind: "targetingSaveInterdiction" }
    > => effect.kind === "targetingSaveInterdiction",
  );
  return effect === undefined
    ? undefined
    : boundTargetingSaveInterdictionEffect(state, effect);
}

export const sanctuaryRouteSurfaceByTag = {
  FreshRouteSurface: "fresh",
  WardCreationRouteSurface: "wardCreation",
  DirectAttackFailedSaveLossRouteSurface: "directAttackFailedSaveLoss",
  DirectSpellSuccessfulSavePassThroughRouteSurface:
    "directSpellSuccessfulSavePassThrough",
  LegalReplacementTargetRouteSurface: "legalReplacementTarget",
  IllegalReplacementTargetRouteSurface: "illegalReplacementTarget",
  AreaEffectExcludedRouteSurface: "areaEffectExcluded",
  WardedAttackRollEarlyEndRouteSurface: "wardedAttackRollEarlyEnd",
  WardedSpellCastEarlyEndRouteSurface: "wardedSpellCastEarlyEnd",
  WardedDamageEarlyEndRouteSurface: "wardedDamageEarlyEnd",
} as const satisfies Readonly<Record<string, string>>;

type SanctuaryRouteSurface =
  (typeof sanctuaryRouteSurfaceByTag)[keyof typeof sanctuaryRouteSurfaceByTag];

export type SanctuaryRouteProjection = {
  readonly surface: SanctuaryRouteSurface;
  readonly route: readonly ReducerRouteEvent[];
};

type PresentedBonusActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionSpell" }
  >;
};

export function observeWardCreationRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const act = presentedBonusActionSanctuaryAct(battle);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(
          requireHole(act.initialHoles, "spellTargetList"),
          casterId,
          sanctuaryUnitId,
          [wardedId],
        ),
      ],
    }),
  );
  return routeProjection("wardCreation", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(act.routeEvents, "Sanctuary discovery"),
    ...requirePublicRouteEvents(resolved.routeEvents, "Sanctuary resolution"),
  ]);
}

export function observeDirectAttackLostRoute(): SanctuaryRouteProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected direct attack to request Sanctuary outcome.",
  );
  const lost = requireResolved(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: false,
          withoutRoll: true,
          failedOutcome: { kind: "loseAttackOrSpell" },
        }),
      ],
    }),
  );
  return routeProjection("directAttackFailedSaveLoss", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(lost.routeEvents, "Sanctuary attack loss"),
  ]);
}

export function observeDirectSpellSuccessfulSaveRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const warded = castSanctuary(battle.state, wardedId);
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, warded),
    fireBoltUnitId,
  );
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    fireBoltUnitId,
    casterId,
    wardedId,
  );
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [targetFill],
    }),
    "Expected direct spell to request Sanctuary outcome.",
  );
  const afterSave = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: true,
          withoutRoll: true,
        }),
      ],
    }),
    "Expected successful Sanctuary save to continue to the spell attack roll.",
  );
  return routeProjection("directSpellSuccessfulSavePassThrough", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(afterSave.routeEvents, "Sanctuary spell save"),
  ]);
}

export function observeLegalReplacementTargetRoute(): SanctuaryRouteProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected original attack target to request Sanctuary outcome.",
  );
  const retargeted = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: false,
          withoutRoll: true,
          failedOutcome: {
            kind: "newTarget",
            targetId: replacementId,
            spatialFacts:
              attackTargetFill(targetHole, attackerId, replacementId)
                .spatialFacts ?? [],
            replacementTargetKind: "attackRoll",
          },
        }),
      ],
    }),
    "Expected legal Sanctuary replacement target to continue to attack roll.",
  );
  return routeProjection("legalReplacementTarget", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      retargeted.routeEvents,
      "Sanctuary legal replacement",
    ),
  ]);
}

export function observeIllegalReplacementTargetRoute(): SanctuaryRouteProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected original attack target to request Sanctuary outcome.",
  );
  const rejected = resolveBattleSubject({
    state: warded,
    subject: attack.subject,
    fills: [
      targetFill,
      sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
        succeeded: false,
        withoutRoll: true,
        failedOutcome: {
          kind: "newTarget",
          targetId: attackerId,
          spatialFacts:
            attackTargetFill(targetHole, attackerId, attackerId).spatialFacts ??
            [],
          replacementTargetKind: "attackRoll",
        },
      }),
    ],
  });
  expect(rejected).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message:
      "sanctuary-selected-identity-attacker isn't one of the creatures that the attack or spell can target instead.",
  });
  return routeProjection("illegalReplacementTarget", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      rejected.routeEvents,
      "Sanctuary illegal replacement",
    ),
  ]);
}

export function observeAreaEffectExclusionRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const warded = advanceRoundToCaster(castSanctuary(battle.state, wardedId));
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, warded),
    burningHandsUnitId,
  );
  const needsDamage = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [
        savingThrowOutcomeFill(
          requireHole(act.initialHoles, "savingThrowOutcome"),
          [
            {
              targetId: wardedId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ],
        ),
      ],
    }),
    "Expected area-effect spell to continue to damage roll.",
  );
  return routeProjection("areaEffectExcluded", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      act.routeEvents,
      "Sanctuary area-effect discovery",
    ),
    ...requirePublicRouteEvents(
      needsDamage.routeEvents,
      "Sanctuary area-effect resolution",
    ),
  ]);
}

export function observeAttackRollEarlyEndRoute(): SanctuaryRouteProjection {
  const selfWarded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), attackerId),
  );
  const attack = attackAct(selfWarded, wardedId);
  const targetFill = attackTargetFill(
    requireHole(attack.initialHoles, "targetChoice"),
    attackerId,
    wardedId,
  );
  const needsAttackRoll = requireNeedsHoles(
    resolveBattleSubject({
      state: selfWarded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected warded attacker to reach attack roll.",
  );
  const afterAttackRoll = resolveBattleSubject({
    state: selfWarded,
    subject: attack.subject,
    fills: [
      targetFill,
      attackRollFill(
        requireHole(
          battleResolutionHolesForTest(needsAttackRoll),
          "attackRoll",
        ),
        {
          total: 1,
          naturalD20: 1,
        },
      ),
    ],
  });
  progressedState(afterAttackRoll);
  return routeProjection("wardedAttackRollEarlyEnd", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      afterAttackRoll.routeEvents,
      "Sanctuary Attack Roll early end",
    ),
  ]);
}

export function observeSpellCastEarlyEndRoute(): SanctuaryRouteProjection {
  const battle = battleSessionWithSanctuary();
  const selfWarded = advanceRoundToCaster(
    castSanctuary(battle.state, casterId),
  );
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, selfWarded),
    longstriderUnitId,
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: selfWarded,
      subject: act.subject,
      fills: [
        spellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          longstriderUnitId,
          casterId,
          casterId,
        ),
      ],
    }),
  );
  return routeProjection("wardedSpellCastEarlyEnd", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      resolved.routeEvents,
      "Sanctuary spell-cast early end",
    ),
  ]);
}

export function routeProjection(
  surface: SanctuaryRouteSurface,
  route: readonly BattleReducerRouteEvent[],
): SanctuaryRouteProjection {
  return { surface, route };
}

export function requirePublicRouteEvents(
  routeEvents: readonly BattleReducerRouteEvent[] | undefined,
  label: string,
): readonly BattleReducerRouteEvent[] {
  if (routeEvents === undefined || routeEvents.length === 0) {
    throw new Error(`Expected public reducer route events for ${label}.`);
  }
  return routeEvents;
}

function presentedBonusActionSanctuaryAct(
  session: BattleRuntimeSession,
): PresentedBonusActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is PresentedBonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        sanctuaryUnitId,
  );
  if (act === undefined) {
    throw new Error("Expected presented Sanctuary Bonus Action spell act.");
  }
  return act;
}
