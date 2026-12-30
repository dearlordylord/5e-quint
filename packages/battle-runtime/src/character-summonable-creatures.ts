import { statBlockId } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { SpellMechanics, SpellRecord } from "@dnd/surface/surface/types";
import { Option, Result } from "effect";

import type {
  SpellPresentationSource,
  BattleStatBlockPresentationSource,
  SummonableCreaturePresentations,
} from "./battle-runtime-context.ts";
import type { SummonableCreatures } from "./character-battle-resource-execution.ts";
import {
  effectiveCharacterBattlePreparedSpells,
  type CharacterBattleSpellcastingState,
} from "./character-battle-resources.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { mapReadonlyNonEmptyArray } from "./readonly-non-empty-array.ts";
import type { SummoningCast } from "./procedure-execution/spell-execution-vocabulary.ts";
import { projectAuthoredStatBlock } from "./stat-block-authored-projection.ts";
import { admitStatBlockCombatantTemplate } from "./stat-block-combatant-admission.ts";
import type { BattleStatBlockExecutionSource } from "./stat-block-execution-state.ts";
import {
  settledSpeeds,
  spellNamesItsCreature,
  spellPrintsItsCreature,
} from "./summonable-creature-mechanics.ts";
import { summonableCreatureProjections } from "./summonable-creature-projection.ts";

/**
 * Everything the character's summoning spells can bring into the battle, by
 * the casting that brings it: what the reducer needs, and what the table reads.
 */
export function characterSummonableCreatures(input: {
  readonly summonerId: CombatantId;
  readonly spells: readonly SpellPresentationSource[];
  readonly spellcasting: CharacterBattleSpellcastingState | undefined;
}): {
  readonly summonableCreatures: readonly SummonableCreatures[];
  readonly presentations: readonly SummonableCreaturePresentations[];
} {
  const summonable = input.spells.flatMap(({ procedureRef, invocation }) => {
    const statBlocks = summonableStatBlocks(invocation, input.spellcasting);
    return statBlocks === null ? [] : [{ procedureRef, statBlocks }];
  });
  return {
    summonableCreatures: summonable.map(({ procedureRef, statBlocks }) => ({
      procedureRef,
      templates: mapReadonlyNonEmptyArray(statBlocks, ({ runtime }) =>
        combatantTemplate(runtime, input.summonerId),
      ),
    })),
    presentations: summonable.map(({ procedureRef, statBlocks }) => ({
      procedureRef,
      creatures: mapReadonlyNonEmptyArray(
        statBlocks,
        ({ presentation }) => presentation,
      ),
    })),
  };
}

type SummonableStatBlock = {
  readonly runtime: BattleStatBlockExecutionSource;
  readonly presentation: BattleStatBlockPresentationSource;
};

function mechanicsOfSpell(
  spellcasting: CharacterBattleSpellcastingState | undefined,
  spellId: string,
): SpellMechanics | undefined {
  return authoredSpells(spellcasting).find(({ id }) => id === spellId)
    ?.mechanics;
}

/** The Stat Block of each of the casting's forms, or null when it makes no creature. */
function summonableStatBlocks(
  invocation: SpellPresentationSource["invocation"],
  spellcasting: CharacterBattleSpellcastingState | undefined,
): ReadonlyNonEmptyArray<SummonableStatBlock> | null {
  if (
    invocation.procedure !== "creatureSummoning" &&
    invocation.procedure !== "creatureReanimation"
  )
    return null;
  const mechanics = mechanicsOfSpell(spellcasting, invocation.spell.id);
  const catalog = spellcasting?.summonableStatBlocks ?? [];
  const statBlocks =
    invocation.procedure === "creatureSummoning"
      ? (printedStatBlocks(
          mechanics,
          invocation.summoningCast,
          invocation.spell.id,
        ) ?? namedStatBlocks(mechanics, invocation.summoningCast, catalog))
      : reanimatedStatBlocks(mechanics, catalog);
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the spell was admitted from this source, with each creature it brings in. */
  if (statBlocks === null)
    throw new Error("A summoning spell names creatures that battle can run.");
  return statBlocks;
}

/** The spell prints the Stat Block, so its id names both. */
function printedStatBlocks(
  mechanics: SpellMechanics | undefined,
  cast: SummoningCast,
  spellId: string,
): ReadonlyNonEmptyArray<SummonableStatBlock> | null {
  const projections =
    mechanics?.family === "spawned_creature" &&
    spellPrintsItsCreature(mechanics)
      ? summonableCreatureProjections(mechanics, cast)
      : null;
  return projections === null
    ? null
    : mapReadonlyNonEmptyArray(
        projections,
        ({ runtime, presentation }): SummonableStatBlock => ({
          runtime: { ...runtime, id: statBlockId(spellId) },
          presentation,
        }),
      );
}

/** The Stat Block the spell names, with the Speeds it has in the spell. */
function namedStatBlocks(
  mechanics: SpellMechanics | undefined,
  cast: SummoningCast,
  catalog: readonly StatBlockRecord[],
): ReadonlyNonEmptyArray<SummonableStatBlock> | null {
  if (
    mechanics?.family !== "spawned_creature" ||
    !spellNamesItsCreature(mechanics)
  )
    return null;
  const { monsterId, overrides } = mechanics.creature;
  const [named] = catalogStatBlock(catalog, monsterId);
  return named === undefined
    ? null
    : withSpeedsOfSpell(named, overrides?.speeds, cast);
}

function withSpeedsOfSpell(
  named: SummonableStatBlock,
  speedsOfSpell: Parameters<typeof settledSpeeds>[0] | undefined,
  cast: SummoningCast,
): ReadonlyNonEmptyArray<SummonableStatBlock> | null {
  if (speedsOfSpell === undefined) return [named];
  const speeds = settledSpeeds(speedsOfSpell, cast);
  const { runtime, presentation } = named;
  return speeds === null
    ? null
    : [
        {
          runtime: { ...runtime, statBlock: { ...runtime.statBlock, speeds } },
          presentation,
        },
      ];
}

function catalogStatBlock(
  catalog: readonly StatBlockRecord[],
  monsterId: string,
): readonly SummonableStatBlock[] {
  const record = catalog.find(({ id }) => id === monsterId);
  return record === undefined
    ? []
    : Option.toArray(Result.getSuccess(projectAuthoredStatBlock(record)));
}

/** The Stat Blocks the spell names. Each of its slots names the same ones. */
function reanimatedStatBlocks(
  mechanics: SpellMechanics | undefined,
  catalog: readonly StatBlockRecord[],
): ReadonlyNonEmptyArray<SummonableStatBlock> | null {
  if (mechanics?.family !== "reanimated_creature") return null;
  const [first, ...others] = mechanics.menu[0].options.flatMap(
    ({ monsterId }) => catalogStatBlock(catalog, monsterId),
  );
  return first === undefined ? null : [first, ...others];
}

/**
 * The spellcasting with only those Stat Blocks that battle can run, so a spell
 * that names another isn't offered.
 */
export function spellcastingWithRunnableStatBlocks(
  spellcasting: CharacterBattleSpellcastingState | undefined,
): CharacterBattleSpellcastingState | undefined {
  return spellcasting?.summonableStatBlocks === undefined
    ? spellcasting
    : {
        ...spellcasting,
        summonableStatBlocks:
          spellcasting.summonableStatBlocks.filter(statBlockIsRunnable),
      };
}

const PROBE_COMBATANT_ID = combatantId("summonable-stat-block");

function statBlockIsRunnable(record: StatBlockRecord): boolean {
  return Result.isSuccess(
    Result.flatMap(projectAuthoredStatBlock(record), ({ runtime }) =>
      admitStatBlockCombatantTemplate(runtime, PROBE_COMBATANT_ID),
    ),
  );
}

function authoredSpells(
  spellcasting: CharacterBattleSpellcastingState | undefined,
): readonly SpellRecord[] {
  return spellcasting === undefined
    ? []
    : [
        ...effectiveCharacterBattlePreparedSpells(spellcasting),
        ...spellcasting.spellAccesses,
      ].map(({ spell }) => spell);
}

function combatantTemplate(
  statBlock: BattleStatBlockExecutionSource,
  summonerId: CombatantId,
) {
  const template = admitStatBlockCombatantTemplate(statBlock, summonerId);
  /* v8 ignore next 2 -- @preserve -- Internal invariant: the projection settles the creature type and every number, and gives no resources. */
  if (Result.isFailure(template))
    throw new Error("A summoned creature's Stat Block is ready for battle.");
  return template.success;
}
