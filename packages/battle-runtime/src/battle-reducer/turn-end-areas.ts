// The standing areas that hold a creature as its turn ends. Each asks its own save
// or deals its own damage, and the turn is over once all of them are settled.
//
// RAW trace: .references/srd-5.2.1/spells.md, "Grease": "A creature that [...]
// ends its turn there must also succeed on that save"; "Flaming Sphere": "Any
// creature that ends its turn within 5 feet of the sphere makes a Dexterity
// saving throw"; rules-glossary.md, "Simultaneous Effects": the person whose turn
// it is "decides the order in which those things happen".
//
// The battle knows no positions, so it can't tell which areas hold the creature.
// The table reports them one by one, in the order that person picks, and End Turn
// says that no other area holds it.
import type { BattleActiveEffect } from "../active-effect/types.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import type { BattleEffectExecutionRef, CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  sameSpellCombiningKey,
  type SpellCombiningKey,
} from "../procedure-execution/spell-combining-key.ts";
import { awayFromBattlefieldSubjectIssue } from "./away-from-battlefield.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { enclosingBarrierSubjectIssue } from "./enclosing-barrier-acts.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { areaDamageReports } from "./persistent-area-damage-reports.ts";
import { boundPersistentAreaSaveDamageEffect } from "./persistent-area-save-damage-binding.ts";
import { persistentAreaReportHole } from "./persistent-area-save-damage.ts";
import {
  directionalPersistentAreaSavingThrowOutcomeHole,
  movablePersistentAreaSavingThrowOutcomeHole,
  persistentAreaSaveConditionSavingThrowOutcomeHole,
  ramMovablePersistentAreaSavingThrowOutcomeHole,
  type DirectionalPersistentAreaEffect,
  type MovablePersistentAreaEffect,
  type PersistentAreaSaveConditionEffect,
  type RamMovablePersistentAreaEffect,
} from "./persistent-spatial-spell-discovery.ts";
import {
  boundDirectionalPersistentAreaEffect,
  boundPersistentAreaSaveConditionEffect,
} from "./persistent-spell-area-binding.ts";
import { spellProcedureBoundToActiveEffect } from "./spell-active-effect-binding.ts";
import { subjectEndsTurn } from "./turn-ending-subject.ts";
import { participantTakesNoTurns } from "./turn-order-advance.ts";

/**
 * The saves that end the turn once nothing else is due. A turn that is already
 * ending leaves out the areas that have acted on the creature.
 */
export function turnEndAreaSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const acts = [
    ...persistentAreaSaveConditionEndTurnActs(state, actorId),
    ...directionalPersistentAreaEndTurnSaveActs(state, actorId),
    ...ramMovablePersistentAreaEndTurnSaveActs(state, actorId),
    ...movablePersistentAreaEndTurnSaveActs(state, actorId),
  ];
  const { endingTurn } = state.currentTurnResources;
  return endingTurn === undefined
    ? acts
    : acts.filter(
        ({ subject }) =>
          "effectRef" in subject &&
          !areaHasActed(state, actorId, subject.effectRef),
      );
}

/**
 * Whether the area, or another casting of the same spell that is still there, has
 * acted on the creature this turn end. SRD 5.2.1 spells.md, "Combining Spell
 * Effects": "the effects of the same spell cast multiple times don't combine."
 */
function areaHasActed(
  state: BattleState,
  actorId: CombatantId,
  effectRef: BattleEffectExecutionRef,
): boolean {
  const settled =
    state.currentTurnResources.endingTurn?.settledAreaEffectRefs ?? [];
  const area = areaEffect(state, effectRef);
  if (area === undefined || settled.includes(effectRef)) return true;
  const spell = areaSpell(state, area);
  return (
    ("savedThisTurn" in area && area.savedThisTurn.includes(actorId)) ||
    settled.some((ref) => {
      const other = areaEffect(state, ref);
      const otherSpell =
        other === undefined ? undefined : areaSpell(state, other);
      return (
        spell !== undefined &&
        otherSpell !== undefined &&
        sameSpellCombiningKey(spell, otherSpell)
      );
    })
  );
}

type TurnEndAreaEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind:
      | "persistentAreaSaveCondition"
      | "directionalPersistentArea"
      | "persistentAreaSaveDamage";
  }
>;

function areaEffect(
  state: BattleState,
  effectRef: BattleEffectExecutionRef,
): TurnEndAreaEffect | undefined {
  return [...state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .find(
      (effect): effect is TurnEndAreaEffect =>
        (effect.kind === "persistentAreaSaveCondition" ||
          effect.kind === "directionalPersistentArea" ||
          effect.kind === "persistentAreaSaveDamage") &&
        effect.effectRef === effectRef,
    );
}

function areaSpell(
  state: BattleState,
  effect: TurnEndAreaEffect,
): SpellCombiningKey | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  return "spellCombiningKey" in facts ? facts.spellCombiningKey : undefined;
}

/** Whether an area could still act on the creature as its turn ends. */
export function areaIsDueAtTurnEnd(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): boolean {
  if (!state.combatants.has(actorId) || participantTakesNoTurns(state, actorId))
    return false;
  const reaches = (subject: BattleSubject) =>
    awayFromBattlefieldSubjectIssue(state, subject) === null &&
    enclosingBarrierSubjectIssue(state, subject) === null;
  return (
    turnEndAreaSaveActs(state, actorId).some(({ subject }) =>
      reaches(subject),
    ) ||
    [...state.combatants.values()].some(({ activeEffects }) =>
      activeEffects.some(
        (effect) =>
          effect.kind === "persistentAreaSaveDamage" &&
          areaDamageReports(
            {
              state,
              ...optionalProperty("battleObserverSenses", battleObserverSenses),
            },
            effect,
            actorId,
          ).some((report) => {
            const { subject } = report.resolution;
            return (
              subject.areaMembershipTrigger.kind === "turnEndInArea" &&
              reaches(subject) &&
              persistentAreaReportHole(report) !== null
            );
          }),
      ),
    )
  );
}

/**
 * The battle while the turn is ending: what the creature did with its turn is
 * over, and `settledAreaEffectRef`, if any, has acted on it.
 */
export function stateWithEndingTurn(
  state: BattleState,
  settledAreaEffectRef: BattleEffectExecutionRef | undefined,
): BattleState {
  const settled =
    state.currentTurnResources.endingTurn?.settledAreaEffectRefs ?? [];
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      actionResources: [],
      currentHasBonusAction: false,
      endingTurn: {
        settledAreaEffectRefs:
          settledAreaEffectRef === undefined
            ? settled
            : [...settled, settledAreaEffectRef],
      },
    },
  };
}

/** Why an area's save can't be reported as the turn ends, or null. */
export function settledAreaSaveIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const actorId = currentActorId(state);
  return state.currentTurnResources.endingTurn !== undefined &&
    subjectReportsTurnEndArea(subject, actorId) &&
    !turnEndAreaSaveActs(state, actorId).some((act) =>
      sameBattleSubject(act.subject, subject),
    )
    ? "This area has already acted on the creature as its turn ends."
    : null;
}

/** The area whose save this subject reports as the creature's turn ends. */
export function turnEndAreaEffectRefOf(
  subject: BattleSubject,
): BattleEffectExecutionRef | undefined {
  return subjectReportsTurnEndArea(subject, subject.actorId) &&
    "effectRef" in subject
    ? subject.effectRef
    : undefined;
}

function subjectReportsTurnEndArea(
  subject: BattleSubject,
  actorId: CombatantId,
): boolean {
  return subjectEndsTurn(subject, actorId) && "trigger" in subject;
}

function persistentAreaSaveConditionEndTurnActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants].flatMap(([, combatant]) =>
    combatant.activeEffects.flatMap(
      (effect): readonly BattleActDiscoveryCandidate[] => {
        if (effect.kind !== "persistentAreaSaveCondition") {
          return [];
        }
        const boundEffect = boundPersistentAreaSaveConditionEffect(
          state,
          effect,
        );
        if (boundEffect === undefined) {
          return [];
        }
        return [
          persistentAreaSaveConditionSaveAct(
            state,
            actorId,
            boundEffect,
            "endsTurnInArea",
          ),
        ];
      },
    ),
  );
}

export function persistentAreaSaveConditionSaveAct(
  state: BattleState,
  actorId: CombatantId,
  effect: PersistentAreaSaveConditionEffect,
  trigger: "entersArea" | "endsTurnInArea",
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "persistentAreaSaveConditionSave",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger,
    },
    initialHoles: [
      persistentAreaSaveConditionSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        trigger,
      ),
    ],
  };
}

export function activeDirectionalPersistentAreaEffects(
  state: BattleState,
): readonly DirectionalPersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "directionalPersistentArea") {
        return [];
      }
      const boundEffect = boundDirectionalPersistentAreaEffect(state, effect);
      return boundEffect === undefined ? [] : [boundEffect];
    }),
  );
}

function directionalPersistentAreaEndTurnSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeDirectionalPersistentAreaEffects(state).map((effect) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "directionalPersistentAreaSave" as const,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      directionId: effect.directionId,
      trigger: "endsTurnInLine" as const,
    },
    initialHoles: [
      directionalPersistentAreaSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        "endsTurnInLine",
      ),
    ],
  }));
}

function ramMovablePersistentAreaEndTurnSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeRamMovablePersistentAreaEffects(state).map((effect) =>
    ramMovablePersistentAreaSaveAct(state, actorId, effect),
  );
}

export function activeRamMovablePersistentAreaEffects(
  state: BattleState,
): readonly RamMovablePersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "persistentAreaSaveDamage") return [];
      const bound = boundPersistentAreaSaveDamageEffect(combatant, effect);
      return bound?.kind === "collisionReposition"
        ? [
            {
              ...bound.effect,
              lifecycle: bound.facts.lifecycle,
              save: { ability: bound.facts.ability, dc: bound.facts.dc },
              ramMaxMoveFeet: bound.facts.ramMaxMoveFeet,
              damage: bound.facts.damage,
            },
          ]
        : [];
    }),
  );
}

export function ramMovablePersistentAreaSaveAct(
  state: BattleState,
  actorId: CombatantId,
  effect: RamMovablePersistentAreaEffect,
): BattleActDiscoveryCandidate {
  return {
    subject: {
      tag: "runtimeCommand",
      actorId,
      command: "movableZoneSave",
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger: "endsTurnWithinFiveFeetOfSphere",
    },
    initialHoles: [
      ramMovablePersistentAreaSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        "endsTurnWithinFiveFeetOfSphere",
      ),
    ],
  };
}

export function activeMovablePersistentAreaEffects(
  state: BattleState,
): readonly MovablePersistentAreaEffect[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) => {
      if (effect.kind !== "persistentAreaSaveDamage") return [];
      const bound = boundPersistentAreaSaveDamageEffect(combatant, effect);
      return bound?.kind === "directedReposition"
        ? [
            {
              ...bound.effect,
              lifecycle: bound.facts.lifecycle,
              save: { ability: bound.facts.ability, dc: bound.facts.dc },
              repositionMaxMoveFeet: bound.facts.repositionMaxMoveFeet,
              damage: bound.facts.damage,
            },
          ]
        : [];
    }),
  );
}

function movablePersistentAreaEndTurnSaveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  return activeMovablePersistentAreaEffects(state).map((effect) => ({
    subject: {
      tag: "runtimeCommand" as const,
      actorId,
      command: "movableZoneSave" as const,
      areaId: effect.areaId,
      effectRef: effect.effectRef,
      trigger: "endsTurnInArea" as const,
    },
    initialHoles: [
      movablePersistentAreaSavingThrowOutcomeHole(
        state,
        actorId,
        effect,
        "endsTurnInArea",
      ),
    ],
  }));
}
