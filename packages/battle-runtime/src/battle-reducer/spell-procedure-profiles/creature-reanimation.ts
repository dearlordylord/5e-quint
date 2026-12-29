// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-reanimation
//
// SRD 5.2.1, spells.md, "Animate Dead": "Choose a pile of bones or a corpse of
// a Medium or Small Humanoid within range. The target becomes an Undead
// creature: a Skeleton if you chose bones or a Zombie if you chose a corpse
// (see "Monsters" for the stat blocks). ... Each of the creatures must come
// from a different corpse or pile of bones."
//
// The Stat Blocks the spell can make are prepared before the battle
// (character-summonable-creatures.ts). The table picks among the remains that
// lie there, of which the battle knows only the creatures that died in it.

import {
  spellMechanicsHeaderPath,
  spellReanimationPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { ReanimatedCreatureMechanics } from "@dnd/surface/surface/types";
import {
  movementFeet,
  PositiveInteger,
  type ReadonlyNonEmptyArray,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import { Schema } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import { SpellCombiningKeySchema } from "../../procedure-execution/spell-combining-key.ts";
import type { SpellCreatureReanimation } from "../../procedure-execution/spell-execution-vocabulary.ts";
import { mapReadonlyNonEmptyArray } from "../../readonly-non-empty-array.ts";
import {
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
  PositiveIntegerSchema,
  SPELL_REANIMATION_FORM_FIELDS,
} from "../codec-building-blocks.ts";
import { fillsOfKind } from "../damage-lifecycle-answers.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { battleWithReanimatedCreatures } from "../reanimated-creature-combatants.ts";
import {
  reanimatedCreaturesHole,
  reanimatedCreaturesIssue,
} from "../reanimated-creatures.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import { spendConfiguredSpellCastResources } from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellAdmissionContext,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellMechanicsObjectHasOnlyKeys,
  spellProcedureNonEmpty,
  unsupportedSpellMechanics,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "creatureReanimation";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type ReanimatedCreaturesFill = Extract<
  BattleFill,
  { readonly kind: "reanimatedCreatures" }
>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type MenuRow = ReanimatedCreatureMechanics["menu"][number];

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported creature reanimation fact: ${failedFact}.`,
  };
}

/**
 * How near the summoner has to be to command the creatures, which act on their
 * own Initiative count and Dodge without orders, or undefined when the spell
 * controls them another way.
 */
function ordersRangeFeet({
  control,
}: ReanimatedCreatureMechanics): number | undefined {
  return control.initiative === "own_roll" &&
    control.commandCost.kind === "bonus_action" &&
    control.defaultBehavior === "dodge_and_avoid" &&
    spellMechanicsObjectHasOnlyKeys(control, [
      "initiative",
      "commandCost",
      "commandRangeFeet",
      "defaultBehavior",
    ])
    ? control.commandRangeFeet
    : undefined;
}

function sameForms(row: MenuRow, other: MenuRow): boolean {
  return (
    row.options.length === other.options.length &&
    row.options.every(({ monsterId, remains }, index) => {
      const counterpart = other.options[index];
      return (
        counterpart?.monsterId === monsterId && counterpart.remains === remains
      );
    })
  );
}

/**
 * Every slot makes the same creatures, each from remains of its own kind, and
 * its count is the casting's total. A spell whose slots choose between
 * creatures, each with a count of its own, has another shape.
 */
function everySlotMakesTheSameCreatures({
  menu,
}: ReanimatedCreatureMechanics): boolean {
  const [firstRow] = menu;
  const remains = firstRow.options.map((option) => option.remains);
  return (
    new Set(remains).size === remains.length &&
    menu.every(
      (row) =>
        sameForms(row, firstRow) &&
        row.options.every(({ count }) => count === row.options[0].count),
    )
  );
}

const controlIssue = () => issue("control", spellReanimationPath("control"));

/** What battle can't run, apart from the range and the control. */
function otherIssues(mechanics: ReanimatedCreatureMechanics): readonly Issue[] {
  return [
    ...(mechanics.castingTime.kind === "minutes"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(mechanics.duration.kind === "instantaneous"
      ? []
      : [issue("duration", spellMechanicsHeaderPath("duration"))]),
    ...(mechanics.targetKind === "corpse_of_small_or_medium_humanoid" &&
    mechanics.menu.some(({ options }) =>
      options.some(({ remains }) => remains === "bones"),
    )
      ? [issue("targetKind", spellReanimationPath("remains"))]
      : []),
    ...(mechanics.nightOnly === undefined
      ? []
      : [issue("nightOnly", spellMechanicsHeaderPath("castingTime"))]),
  ];
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly reanimation: Omit<SpellCreatureReanimation, "maxCreatures">;
};

function maxCreaturesInSlot(
  { menu }: ReanimatedCreatureMechanics,
  spellLevel: SpellSlotLevel,
): PositiveInteger | undefined {
  const row = menu.find(({ slotLevel }) => slotLevel === spellLevel);
  return row === undefined
    ? undefined
    : PositiveInteger(Number(row.options[0].count));
}

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (
    mechanics.family !== "reanimated_creature" ||
    !everySlotMakesTheSameCreatures(mechanics)
  )
    return { tag: "notRepresented" };
  const rangeFeet = spellDefinitionPointRangeFeet(mechanics.range);
  const ordersWithinFeet = ordersRangeFeet(mechanics);
  const others = otherIssues(mechanics);
  if (rangeFeet === undefined)
    return unsupportedSpellMechanics(
      issue("range", spellMechanicsHeaderPath("range")),
      ...(ordersWithinFeet === undefined ? [controlIssue()] : []),
      ...others,
    );
  if (ordersWithinFeet === undefined)
    return unsupportedSpellMechanics(controlIssue(), ...others);
  const unsupported = spellProcedureNonEmpty(others);
  if (unsupported !== undefined)
    return unsupportedSpellMechanics(...unsupported);
  return supportedMechanics(source, mechanics, {
    rangeFeet,
    ordersWithinFeet: movementFeet(ordersWithinFeet),
    forms: mapReadonlyNonEmptyArray(
      mechanics.menu[0].options,
      ({ remains }, index) => ({
        formOrdinal: PositiveInteger(index + 1),
        remains,
      }),
    ),
  });
}

function supportedMechanics(
  source: SpellMechanicsAdmissionSource,
  mechanics: ReanimatedCreatureMechanics,
  reanimation: Facts["reanimation"],
): Extract<ReturnType<typeof admitMechanics>, { readonly tag: "supported" }> {
  const facts = { ...source.spellDefinitionRuleFacts, reanimation };
  const consumed: ReadonlyNonEmptyArray<SpellMechanicsBranchPath> = [
    spellMechanicsHeaderPath("family"),
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellReanimationPath("remains"),
    spellReanimationPath("creatures"),
    spellReanimationPath("control"),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      // Control lasts 24 hours, so its renewal is for the time between battles.
      evidence: { consumed, unowned: [spellReanimationPath("controlRenewal")] },
      admit: (spell, ctx) =>
        !statBlocksAreReady(mechanics, ctx)
          ? []
          : leveledSpellInvocationOptions(spell, ctx).flatMap(
              ({ spellLevel, facts: casting }): readonly Invocation[] => {
                const maxCreatures = maxCreaturesInSlot(mechanics, spellLevel);
                return maxCreatures === undefined
                  ? []
                  : [
                      {
                        ...casting,
                        procedure: PROCEDURE,
                        actionCost: spellAdmissionActionCost(
                          ctx,
                          "magicAction",
                        ),
                        reanimation: { ...reanimation, maxCreatures },
                      },
                    ];
              },
            ),
    },
  };
}

/** The caster's battle was given the Stat Block of each creature the spell makes. */
function statBlocksAreReady(
  { menu }: ReanimatedCreatureMechanics,
  ctx: SpellAdmissionContext,
): boolean {
  return (
    ctx.kind === "character" &&
    menu[0].options.every(
      ({ monsterId }) => ctx.summonableStatBlockIds?.has(monsterId) === true,
    )
  );
}

function castHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
) {
  return reanimatedCreaturesHole(state, {
    summonerId: actorId,
    sourceProcedureRef: invocation.sourceProcedureRef,
    reanimation: invocation.reanimation,
  });
}

function discoverCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): readonly BattleActDiscoveryCandidate[] {
  return [
    actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, [
      castHole(state, actorId, invocation),
    ]),
  ];
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const hole = castHole(state, input.actorId, input.invocation);
  const [fill, ...repeated] = fillsOfKind(fills, "reanimatedCreatures");
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  const issueMessage =
    repeated.length === 0 && fillsBelongToSpellCastHoles(fills, [hole.holeId])
      ? reanimatedCreaturesIssue(state, hole, fill.value)
      : "The spell asks only for the creatures it makes.";
  return issueMessage === null
    ? resolveReanimation(input, fill)
    : invalidResult(state, "invalidFill", issueMessage);
}

function resolveReanimation(
  input: ResolveInput,
  { value }: ReanimatedCreaturesFill,
): BattleResolutionResult {
  const { sourceProcedureRef, spellCombiningKey, reanimation } =
    input.invocation;
  // Each of the casting's Magic actions could be answered with a Reaction, the
  // last of them earlier this turn, so finishing it opens no window of its own.
  const cast = spendConfiguredSpellCastResources({
    resolution: input,
    state: input.input.state,
  });
  return cast.tag === "invalid"
    ? cast
    : resolvedResult(
        battleWithReanimatedCreatures({
          state: cast.state,
          summonerId: input.actorId,
          sourceProcedureRef,
          spellCombiningKey,
          ordersWithinFeet: reanimation.ordersWithinFeet,
          reanimated: value,
        }),
      );
}

export const creatureReanimationProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      spellCombiningKey: SpellCombiningKeySchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      reanimation: Schema.Struct({
        rangeFeet: MovementFeet,
        maxCreatures: PositiveIntegerSchema,
        forms: Schema.NonEmptyArray(
          Schema.Struct(SPELL_REANIMATION_FORM_FIELDS),
        ),
        ordersWithinFeet: MovementFeet,
      }),
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct,
  resolve,
};
