// The roll modifier battle shared by the identity table and the route replay.
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import { characterAttackSubjectForTest } from "./battle-runtime.test-support.ts";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import {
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
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  startBattle,
  type BattleCreatureInit,
  type CharacterBattleCreatureInit,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleActsWithReducerRouteEvents } from "./battle-act-composition.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

export type RollModifierBuffSpellId =
  | "bless"
  | "bane"
  | "guidance"
  | "resistance"
  | "shield_of_faith";

export type ActionSpellAct = ReturnType<
  typeof discoverBattleActCandidates
>[number] & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell"; readonly invocation: unknown }
  >;
};

export const casterId = combatantId("roll-modifier-buff-caster");

export const primaryTargetId = combatantId("roll-modifier-buff-target");

export const secondaryTargetId = combatantId(
  "roll-modifier-buff-second-target",
);

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Roll modifier buff selected identity Unit catalog must build.",
  );
}

export const unitLibrary = unitCatalogResult.catalog;

export function rollModifierBuffBattle(
  input: {
    readonly cantrips?: readonly SpellRecord[];
    readonly preparedSpells?: readonly SpellRecord[];
    readonly spellSlots?: readonly {
      readonly spellLevel: 1;
      readonly count: number;
    }[];
    readonly includeSecondaryTarget?: boolean;
  } = {},
): BattleState {
  const result = startBattle({
    battleId: battleId("roll-modifier-buff-selected-identity"),
    combatants: [
      rollModifierBuffCreature({
        combatantId: casterId,
        displayName: "Roll modifier caster",
        initiative: 20,
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: input.cantrips ?? [],
          preparedSpells: input.preparedSpells ?? [],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: input.spellSlots ?? [{ spellLevel: 1, count: 2 }],
        },
      }),
      rollModifierBuffCreature({
        combatantId: primaryTargetId,
        displayName: "Roll modifier target",
        initiative: 10,
      }),
      ...(input.includeSecondaryTarget === true
        ? [
            rollModifierBuffCreature({
              combatantId: secondaryTargetId,
              displayName: "Roll modifier second target",
              initiative: 9,
            }),
          ]
        : []),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function rollModifierBuffCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly spellcasting?: Extract<
    CharacterBattleCreatureInit,
    { readonly kind: "character" }
  >["spellcasting"];
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      ammunitionStocks: [],
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [],
      classLevels: [{ className: "cleric", level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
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

export function spellRecord(spellId: RollModifierBuffSpellId): SpellRecord {
  const unit = unitLibrary.requireUnit(spellId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${spellId} to be a Spell.`);
  }
  return unit;
}

export function actionSpellAct(
  state: BattleState,
  spellId: RollModifierBuffSpellId,
): ActionSpellAct {
  const act = battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  ).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell",
  );
  if (act === undefined) {
    throw new Error(`Expected ${spellId} action Spell act.`);
  }
  return act;
}

export function unarmedStrikeSubject(
  state: BattleState,
  actorId: CombatantId,
): Extract<BattleSubject, { readonly tag: "action" }> {
  return characterAttackSubjectForTest(state, actorId, "Unarmed Strike");
}

export function requireResolved(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved result, got ${result.tag}.`);
  }
  return result;
}

export function needsReductionHoles(
  result: BattleResolutionResult,
): readonly BattleHole[] {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles result, got ${result.tag}.`);
  }
  return battleResolutionHolesForTest(result);
}

export function requireResultHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected needsHoles result, got ${result.tag}.`);
  }
  return requireHoleFromList(battleResolutionHolesForTest(result), kind);
}

export function requireHoleFromList<K extends BattleHole["kind"]>(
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
