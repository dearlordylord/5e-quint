// A Conjure Woodland Beings battle for the caster-sight tests: the caster's
// senses come through the supported character `grant_sense` route and, for
// normal sight in Darkness, the Eldritch Invocation route; See
// Invisibility and Faerie Fire are constructed effect-state controls.
import { unitId } from "@dnd/shared/game-facts";
import { elapsedTimeTicksFromHours } from "@dnd/shared-algebras/elapsed-time-algebra";
import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord, UnitRecord } from "@dnd/surface/surface/types";
import conjureWoodlandBeingsInput from "../../surface/content/conjure_woodland_beings.json";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "./effect-execution-ref.ts";
import { Result } from "effect";
import type {
  BattleActiveEffect,
  BattleRuntimeSession,
  BattleState,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";

type Sense = "blindsight" | "truesight" | "darkvision" | "tremorsense";
type WoodlandEmanationEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "persistentAreaSaveDamage";
    readonly lifecycle: "originAttached";
  }
>;

export const TARGET_HP = 60;
export const bystanderId = combatantId("caster-sight-bystander");
const emanationAreaId = battleAreaId("caster-sight-conjure-woodland-beings");

export const NEAR: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(5),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

export function senseFeature(
  sense: Sense,
  rangeFeet: number,
  className: "wizard" | "fighter" | "bard" | "rogue" = "wizard",
): UnitRecord {
  return {
    kind: "class_feature",
    id: unitId(`synthetic_${className}_${sense}`),
    name: `Synthetic ${className} ${sense}`,
    provenance: { kind: "synthetic-test", section: "Synthetic test fixture" },
    className,
    acquiredAtLevel: PositiveInteger(1),
    mechanics: {
      family: "passive",
      grants: [{ kind: "grant_sense", sense, rangeFeet }],
    },
  } satisfies UnitRecord;
}

/** An Orc-like species trait granting the sense, for the species route. */
function senseTrait(sense: Sense, rangeFeet: number): UnitRecord {
  return {
    kind: "species_trait",
    id: unitId(`synthetic_species_${sense}`),
    name: `Synthetic Species ${sense}`,
    provenance: { kind: "synthetic-test", section: "Synthetic test fixture" },
    species: "orc",
    mechanics: {
      family: "passive",
      grants: [{ kind: "grant_sense", sense, rangeFeet }],
    },
  } satisfies UnitRecord;
}

function woodlandBeingsRecord(): SpellRecord {
  const unit = decodeUnitRecordSync(conjureWoodlandBeingsInput);
  if (unit.kind !== "spell") throw new Error("Expected a spell record.");
  return unit;
}

export type CasterSightScenario = {
  readonly senses?: readonly (readonly [Sense, number])[];
  /** Grant the senses as species traits instead of class features. */
  readonly sensesFromSpecies?: boolean;
  /** An Eldritch Invocation's normal sight in Darkness, with its range. */
  readonly normalSightInTheDarkFeet?: number;
  readonly casterBlinded?: boolean;
  readonly targetInvisible?: boolean;
  readonly targetUnconscious?: boolean;
  readonly casterSeesInvisible?: boolean;
  readonly targetInvisibilityDenied?: boolean;
};

export function emanationEffect(state: BattleState): WoodlandEmanationEffect {
  const effect = state.combatants
    .get(spellCasterId)
    ?.activeEffects.find(
      (candidate): candidate is WoodlandEmanationEffect =>
        candidate.kind === "persistentAreaSaveDamage" &&
        candidate.lifecycle === "originAttached",
    );
  if (effect === undefined) throw new Error("Expected the Emanation.");
  return effect;
}

export function withEffect(
  state: BattleState,
  combatantId: typeof spellCasterId,
  effect: BattleActiveEffectOccurrenceTemplate,
): BattleState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) throw new Error("Expected the combatant.");
  const allocated = allocateBattleEffectOccurrenceForCreature({
    owner: combatant,
    effect,
  });
  const combatants = new Map(state.combatants);
  combatants.set(combatantId, {
    ...allocated.owner,
    activeEffects: [...allocated.owner.activeEffects, allocated.effect],
  });
  return { ...state, combatants };
}

/** The caster's Emanation cast, with the scenario's controls in place. */
export function castSession(
  scenario: CasterSightScenario,
): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [woodlandBeingsRecord()],
    spellSlots: [{ spellLevel: 4, count: 1 }],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds: [bystanderId],
    casterConditions: scenario.casterBlinded === true ? ["blinded"] : [],
    targetConditions: [
      ...(scenario.targetInvisible === true ? (["invisible"] as const) : []),
      ...(scenario.targetUnconscious === true
        ? (["unconscious"] as const)
        : []),
    ],
    casterUnitRefs: (scenario.senses ?? []).map(([sense, range]) => ({
      unit:
        scenario.sensesFromSpecies === true
          ? senseTrait(sense, range)
          : senseFeature(sense, range),
      supportProfiles: [],
    })),
    casterInvocationFeatures:
      scenario.normalSightInTheDarkFeet === undefined
        ? []
        : [
            {
              tag: "normalSightInTheDark",
              rangeFeet: PositiveInteger(scenario.normalSightInTheDarkFeet),
            },
          ],
  });
  const act = spellAct({
    session,
    spellId: unitId("conjure_woodland_beings"),
    slotLevel: 4,
  });
  const area = requireHole(act.initialHoles, "spellAreaChoice");
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        kind: "spellAreaChoice",
        holeId: area.holeId,
        value: { kind: "selfEmanationArea", areaId: emanationAreaId },
      },
    ],
  });
  if (cast.tag !== "resolved") throw new Error(JSON.stringify(cast));
  const source = emanationEffect(cast.state);
  const controls = [
    ...(scenario.casterSeesInvisible === true
      ? [
          [
            spellCasterId,
            {
              kind: "seeInvisibleAndEthereal",
              sourceProcedureRef: source.sourceProcedureRef,
              sourceCombatantId: spellCasterId,
              expiresAt: {
                kind: "duration",
                durationTicks: Result.getOrThrow(elapsedTimeTicksFromHours(1)),
              },
            },
          ] as const,
        ]
      : []),
    ...(scenario.targetInvisibilityDenied === true
      ? [
          [
            spellTargetId,
            {
              kind: "invisibleBenefitDenied",
              sourceProcedureRef: source.sourceProcedureRef,
              sourceCombatantId: spellCasterId,
              expiresAt: source.expiresAt,
            },
          ] as const,
        ]
      : []),
  ];
  const state = controls.reduce<BattleState>(
    (current, [id, effect]) => withEffect(current, id, effect),
    cast.state,
  );
  return battleRuntimeSessionForTest({ state, context: session.context });
}

export function saveSubject(
  state: BattleState,
  casterSightFacts?: ObserverSightSpatialFacts,
) {
  const effect = emanationEffect(state);
  return {
    tag: "runtimeCommand" as const,
    actorId: spellTargetId,
    command: "persistentAreaSaveDamageSave" as const,
    areaMembershipTrigger: {
      kind: "firstEntryOnTurn" as const,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
    },
    ...(casterSightFacts === undefined ? {} : { casterSightFacts }),
  };
}

export function trigger(
  scenario: CasterSightScenario,
  facts?: ObserverSightSpatialFacts,
) {
  const session = castSession(scenario);
  const result = resolveBattleRuntimeSubject({
    session,
    subject: saveSubject(session.state, facts),
    fills: [],
  });
  return { session, result };
}
