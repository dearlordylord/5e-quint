import {
  abilityScore,
  abilityScoreToMod,
  Integer,
  NonNegativeInteger,
  PositiveInteger,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  StatBlockProcedureOrdinalSchema,
  StatBlockProcedureResourceOrdinalSchema,
} from "@dnd/surface/surface/schema";
import type { StatBlockLiteralValue } from "@dnd/surface/surface/types";

import type { BattleStatBlockPresentationSource } from "./battle-runtime-context.ts";
import { optionalProperty } from "./optional-property.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import type { SummoningCast } from "./procedure-execution/spell-execution-vocabulary.ts";
import {
  authoredTraitPresentations,
  runtimeStatBlockProjection,
} from "./stat-block-authored-projection.ts";
import type { BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import { supportedStatBlockTraitAttackRollModes } from "./statblock-action-execution-support.ts";
import {
  settledSummonableCreatures,
  type InlineCreatureMechanics,
  type SettledCreature,
} from "./summonable-creature-mechanics.ts";

/** One creature a casting can bring in, with every number of its Stat Block settled. */
export type SummonableCreatureProjection = {
  readonly runtime: Omit<BattleStatBlockExecutionSource, "id">;
  readonly presentation: BattleStatBlockPresentationSource;
};

/** What battle needs, and the table reads, of each creature the caster chooses from. */
export function summonableCreatureProjections(
  mechanics: InlineCreatureMechanics,
  cast: SummoningCast,
): ReadonlyNonEmptyArray<SummonableCreatureProjection> | null {
  const creatures = settledSummonableCreatures(mechanics, cast);
  return creatures === null
    ? null
    : mapReadonlyNonEmptyArray(creatures, (creature) =>
        summonableCreatureProjection(mechanics, cast, creature),
      );
}

function summonableCreatureProjection(
  mechanics: InlineCreatureMechanics,
  cast: SummoningCast,
  creature: SettledCreature,
): SummonableCreatureProjection {
  const { displayName, creatureType, traits, attacks, bonusActions } = creature;
  const scores = creature.abilityScores;
  const abilityScores = {
    str: abilityScore(scores.str),
    dex: abilityScore(scores.dex),
    con: abilityScore(scores.con),
    int: abilityScore(scores.int),
    wis: abilityScore(scores.wis),
    cha: abilityScore(scores.cha),
  };
  const initiativeModifier = abilityScoreToMod(abilityScores.dex);
  const attackRollModes = supportedStatBlockTraitAttackRollModes(traits);
  return {
    runtime: {
      challengeRating: {
        kind: "none",
        proficiencyBonus: PositiveInteger(Number(cast.proficiencyBonus)),
      },
      statBlock: runtimeStatBlockProjection(
        {
          creatureType,
          ac: { value: positiveValue(creature.ac) },
          hp: positiveValue(creature.hp),
          abilityScores,
          initiative: {
            modifier: Integer(initiativeModifier),
            score: NonNegativeInteger(10 + initiativeModifier),
          },
          passivePerception: NonNegativeInteger(
            10 + abilityScoreToMod(abilityScores.wis),
          ),
          ...optionalProperty("traits", traits),
        },
        creature.size,
        creature.speeds,
      ),
      procedures: [
        ...attacks.map(({ attack }, index) => ({
          kind: "attack" as const,
          section: "actions" as const,
          procedureOrdinal: procedureOrdinal(index),
          attack,
          resourceRefs: [],
          ...optionalProperty("traitAttackRollModes", attackRollModes),
        })),
        ...bonusActions.map(({ effect }, index) => ({
          kind: "bonusActionEffect" as const,
          section: "bonusActions" as const,
          procedureOrdinal: procedureOrdinal(index),
          effect,
          resourceRefs: [resourceOrdinal(index)],
        })),
      ],
      // No rest ends within a battle, so a Long Rest is any other rest.
      resources: bonusActions.map((_bonusAction, index) => ({
        ordinal: resourceOrdinal(index),
        ownership: "each",
        limit: { kind: "recharge_after_rest" },
      })),
    },
    presentation: {
      displayName,
      communication: {
        kind: "none",
        ...optionalProperty("telepathy", telepathy(mechanics.control)),
      },
      traits: authoredTraitPresentations(traits ?? []),
      orderedProcedures: [
        ...attacks.map(({ name }, index) => ({
          kind: "attack" as const,
          section: "actions" as const,
          procedureOrdinal: procedureOrdinal(index),
          name,
          resourceRefs: [],
        })),
        ...bonusActions.map(({ name }, index) => ({
          kind: "bonusActionEffect" as const,
          section: "bonusActions" as const,
          procedureOrdinal: procedureOrdinal(index),
          name,
          resourceRefs: [resourceOrdinal(index)],
        })),
      ],
      spellPresentationSources: [],
    },
  };
}

function positiveValue({ kind, value }: StatBlockLiteralValue) {
  return { kind, value: PositiveInteger(value) };
}

function telepathy(control: InlineCreatureMechanics["control"]) {
  return control?.telepathy === undefined
    ? undefined
    : { rangeFeet: PositiveInteger(control.telepathy.rangeFeet) };
}

function procedureOrdinal(index: number) {
  return StatBlockProcedureOrdinalSchema.make(PositiveInteger(index + 1));
}

function resourceOrdinal(index: number) {
  return StatBlockProcedureResourceOrdinalSchema.make(
    PositiveInteger(index + 1),
  );
}
