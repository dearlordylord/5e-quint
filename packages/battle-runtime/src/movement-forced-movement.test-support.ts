// The movement battles shared by the identity table and the route replay.
import { ordinaryMovementPath } from "./battle-reducer/movement-path.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
  DieRollResult,
  Hp,
  abilityModifier,
  attackBonus,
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
  battleUnitRefWithSupportProfiles,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  startBattle,
  type AvailableBattleAct,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleFill,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleRolledDiceFill,
  type BattleState,
  type BattleSubject,
  type BattleUnitRef,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleReducerRouteEventsForDiscoveredAct } from "./battle-reducer/reducer-route.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

type MovementCompelledMovementSpellId =
  | "dissonant_whispers"
  | "command"
  | "expeditious_retreat";

type MovementCompelledMovementFeatureId =
  | "ranger_roving"
  | "barbarian_fast_movement"
  | "monk_unarmored_movement";

type ActionSpellAct = AvailableBattleAct & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

type BonusActionDashSpellAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionDashSpell" }
  >;
};

type RuntimeMoveAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "move" }
  >;
};

type RuntimeCommandFleeAct = AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand"; readonly command: "executeCompelledFlee" }
  >;
};

export const casterId = combatantId("movement-forced-movement-caster");

export const targetId = combatantId("movement-forced-movement-target");

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Movement and forced movement selected identity Unit catalog must build.",
  );
}

const unitLibrary = unitCatalogResult.catalog;

export function movementCompelledMovementSpellBattle(
  input: {
    readonly sourceClassName?: "bard" | "cleric" | "wizard";
    readonly preparedSpells?: readonly SpellRecord[];
    readonly spellSlots?: readonly {
      readonly spellLevel: 1;
      readonly count: number;
    }[];
    readonly targetHp?: number;
    readonly targetMaxHp?: number;
  } = {},
): BattleState {
  return movementCompelledMovementBattle({
    caster: {
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: input.sourceClassName ?? "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: input.preparedSpells ?? [],
        featurePreparedSpells: [],
        spellAccesses: [],
        invocationSpellAccesses: [],
        spellbookRitualSpellAccesses: [],
        spellSlots: input.spellSlots ?? [{ spellLevel: 1, count: 2 }],
      },
      classLevels: [{ className: input.sourceClassName ?? "wizard", level: 1 }],
    },
    target: {
      ...(input.targetHp === undefined ? {} : { currentHp: input.targetHp }),
      ...(input.targetMaxHp === undefined ? {} : { maxHp: input.targetMaxHp }),
    },
  });
}

export function fastMovementBattle(): BattleState {
  return movementCompelledMovementBattle({
    battleName: "fast-movement",
    caster: {
      displayName: "Fast Barbarian",
      characterUnitRefs: [featureBattleUnitRef("barbarian_fast_movement")],
      classLevels: [{ className: "barbarian", level: 5 }],
    },
  });
}

export function monkUnarmoredMovementBattle(): BattleState {
  return movementCompelledMovementBattle({
    battleName: "monk-unarmored-movement",
    caster: {
      displayName: "Unarmored Monk",
      characterUnitRefs: [featureBattleUnitRef("monk_unarmored_movement")],
      classLevels: [{ className: "monk", level: 2 }],
    },
  });
}

export function rovingBattle(): BattleState {
  return movementCompelledMovementBattle({
    battleName: "roving",
    caster: {
      displayName: "Roving Ranger",
      characterUnitRefs: [featureBattleUnitRef("ranger_roving")],
      classLevels: [{ className: "ranger", level: 6 }],
    },
  });
}

function movementCompelledMovementBattle(input: {
  readonly battleName?: string;
  readonly caster?: {
    readonly displayName?: string;
    readonly spellcasting?: Extract<
      CharacterBattleCreatureInit,
      { readonly kind: "character" }
    >["spellcasting"];
    readonly characterUnitRefs?: readonly BattleUnitRef[];
    readonly classLevels?: Extract<
      CharacterBattleCreatureInit,
      { readonly kind: "character" }
    >["classLevels"];
  };
  readonly target?: {
    readonly currentHp?: number;
    readonly maxHp?: number;
  };
}): BattleState {
  const result = startBattle({
    battleId: battleId(
      `movement-forced-movement-selected-identity-${
        input.battleName ?? "spell"
      }`,
    ),
    combatants: [
      movementCompelledMovementCreature({
        combatantId: casterId,
        displayName: input.caster?.displayName ?? "Movement spellcaster",
        initiative: 20,
        characterUnitRefs: input.caster?.characterUnitRefs ?? [],
        ...(input.caster?.spellcasting === undefined
          ? {}
          : { spellcasting: input.caster.spellcasting }),
        ...(input.caster?.classLevels === undefined
          ? {}
          : { classLevels: input.caster.classLevels }),
      }),
      movementCompelledMovementCreature({
        combatantId: targetId,
        displayName: "Movement target",
        initiative: 10,
        ...(input.target?.currentHp === undefined
          ? {}
          : { currentHp: input.target.currentHp }),
        ...(input.target?.maxHp === undefined
          ? {}
          : { maxHp: input.target.maxHp }),
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

function movementCompelledMovementCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly spellcasting?: Extract<
    CharacterBattleCreatureInit,
    { readonly kind: "character" }
  >["spellcasting"];
  readonly characterUnitRefs?: readonly BattleUnitRef[];
  readonly classLevels?: Extract<
    CharacterBattleCreatureInit,
    { readonly kind: "character" }
  >["classLevels"];
  readonly currentHp?: number;
  readonly maxHp?: number;
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: input.characterUnitRefs ?? [],
      classLevels: input.classLevels ?? [
        {
          className:
            input.spellcasting?.spellcastingSource.tag === "classSpellcasting"
              ? input.spellcasting.spellcastingSource.className
              : "wizard",
          level: 1,
        },
      ],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(input.currentHp ?? 12),
      maxHp: Hp(input.maxHp ?? 12),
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
      ...(input.spellcasting === undefined
        ? {}
        : { spellcasting: input.spellcasting }),
    },
  };
}

export function spellRecord(
  spellId: MovementCompelledMovementSpellId,
): SpellRecord {
  const unit = unitLibrary.requireUnit(spellId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${spellId} to be a Spell.`);
  }
  return unit;
}

function featureBattleUnitRef(
  unitId: MovementCompelledMovementFeatureId,
): BattleUnitRef {
  const unit = unitLibrary.requireUnit(unitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function actionSpellAct(
  state: BattleState,
  spellId: Extract<
    MovementCompelledMovementSpellId,
    "command" | "dissonant_whispers"
  >,
): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell",
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} action Spell act.`);
  }
  return withReducerRouteEvents(state, act);
}

export function bonusActionDashSpellAct(
  state: BattleState,
  spellId: Extract<MovementCompelledMovementSpellId, "expeditious_retreat">,
): BonusActionDashSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is BonusActionDashSpellAct =>
      candidate.subject.tag === "bonusActionDashSpell",
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} Bonus Action Dash spell act.`);
  }
  return withReducerRouteEvents(state, act);
}

export function moveAct(state: BattleState): RuntimeMoveAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is RuntimeMoveAct =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.actorId === casterId &&
      candidate.subject.command === "move",
  );
  if (act === undefined) {
    throw new Error("Expected runtime Movement command.");
  }
  return withReducerRouteEvents(state, act);
}

export function withReducerRouteEvents<TAct extends AvailableBattleAct>(
  state: BattleState,
  act: TAct,
): TAct & { readonly routeEvents: readonly BattleReducerRouteEvent[] } {
  return {
    ...act,
    routeEvents: battleReducerRouteEventsForDiscoveredAct(state, act) ?? [],
  };
}

export function executeCompelledFleeAct(
  state: BattleState,
): RuntimeCommandFleeAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is RuntimeCommandFleeAct =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.actorId === targetId &&
      candidate.subject.command === "executeCompelledFlee",
  );
  if (act === undefined) {
    throw new Error("Expected Command Flee runtime command.");
  }
  return act;
}

export function requireResultHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles result, got ${result.tag}.`);
  }
  return requireHole(battleResolutionHolesForTest(result), kind);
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
    value: { outcomes },
  };
}

export function damageRollFillWithGroups(
  hole: Pick<BattleHole, "kind" | "holeId">,
  groups: readonly (readonly number[])[],
): BattleRolledDiceFill {
  if (hole.kind !== "rolledDice") {
    throw new Error("Expected rolledDice hole.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: rolledDiceGroups(groups),
  };
}

function rolledDiceGroups(
  groups: readonly (readonly number[])[],
): BattleRolledDiceFill["value"] {
  const [firstGroup, ...restGroups] = groups;
  if (firstGroup === undefined) {
    throw new Error("Expected at least one rolled dice group.");
  }
  return [
    rolledDiceGroup(firstGroup),
    ...restGroups.map((group) => rolledDiceGroup(group)),
  ];
}

function rolledDiceGroup(
  group: readonly number[],
): BattleRolledDiceFill["value"][number] {
  const [firstRoll, ...restRolls] = group;
  if (firstRoll === undefined) {
    throw new Error("Expected at least one die result.");
  }
  return {
    results: [DieRollResult(firstRoll), ...restRolls.map(DieRollResult)],
  };
}

export function movementFill(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  value: {
    readonly speedKind?: Extract<
      BattleFill,
      { readonly kind: "movement" }
    >["value"]["speedKind"];
    readonly distanceFeet: number;
    readonly provokedOpportunityAttacks: Extract<
      BattleFill,
      { readonly kind: "movement" }
    >["value"]["provokedOpportunityAttacks"];
  },
): Extract<BattleFill, { readonly kind: "movement" }> {
  return {
    kind: "movement",
    holeId: hole.holeId,
    value: {
      speedKind: value.speedKind ?? "walk",
      path: ordinaryMovementPath(movementFeet(value.distanceFeet)),
      provokedOpportunityAttacks: value.provokedOpportunityAttacks,
    },
  };
}
