import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { imageFill } from "./illusory-image.test-support.ts";
import {
  characterLevel,
  PositiveInteger,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import { unitId, type UnitId } from "@dnd/shared/game-facts";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  battleCheckpointFrontierEnvelope,
  attackRollFill,
  battleId,
  characterSeed,
  persistentAreaTraitAreaFill,
  spellTargetAllocationFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  spellCasterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  abilityChoiceFill,
  damageTypeChoiceFill,
  persistentAreaSaveDamageAreaFill,
  greaseSavingThrowOutcomeFill,
  directionalPersistentAreaSavingThrowOutcomeFill,
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  savingThrowOutcomeFill,
  insectPlagueAreaFill,
  sleetStormAreaFill,
  spellConditionChoiceFill,
  spellObjectLightTargetFill,
  spellTargetFill,
  spellTargetListFill,
  spellTouchedObjectTargetFill,
  targetAbilityChoicesFill,
  accompaniedTeleportationFill,
  teleportDestinationFill,
  webAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  inspectRegisteredSpellMechanicsForTest,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { battleAreaId, type BattleFill, type BattleHole } from "./index.ts";

const casterId = spellCasterId;
const firstTargetId = combatantId("spell-hole-frontier-target-one");
const secondTargetId = combatantId("spell-hole-frontier-target-two");
const WIZARD_LEVEL = characterLevel(9);
const WIZARD_CANTRIP_CAPACITY = PositiveInteger(4);
const WIZARD_PREPARED_SPELL_CAPACITY = PositiveInteger(14);
const WIZARD_RUNTIME_DETACHED_CANTRIP_IDS = [
  unitId("elementalism"),
  unitId("mage_hand"),
  unitId("mending"),
  unitId("message"),
  unitId("minor_illusion"),
  unitId("prestidigitation"),
] as const;
const WIZARD_RUNTIME_DETACHED_PREPARED_SPELL_IDS = [
  unitId("alarm"),
  unitId("comprehend_languages"),
  unitId("floating_disk"),
  unitId("silent_image"),
  unitId("unseen_servant"),
  unitId("arcane_lock"),
  unitId("gentle_repose"),
] as const;
const CATALOG_REPLAY_FRONTIER_LIMIT = PositiveInteger(20);
const WIZARD_SPELL_SLOTS = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: 1 },
] as const;

function exactCapacityLoadouts<T>(
  values: readonly T[],
  capacity: PositiveInteger,
): readonly (readonly T[])[] {
  if (values.length < capacity) {
    throw new Error(
      `Expected at least ${capacity} values for an exact-capacity loadout.`,
    );
  }
  return Array.from(
    { length: Math.ceil(values.length / capacity) },
    (_, loadoutIndex) => {
      const loadout = values.slice(
        loadoutIndex * capacity,
        (loadoutIndex + 1) * capacity,
      );
      return loadout.length === capacity
        ? loadout
        : [...loadout, ...values.slice(0, capacity - loadout.length)];
    },
  );
}

function spellsInClassListOrder(
  spellIds: readonly UnitId[],
  spellsById: ReadonlyMap<UnitId, SpellRecord>,
): Result.Result<
  readonly SpellRecord[],
  {
    readonly tag: "classSpellListCatalogJoinIssue";
    readonly missingSpellIds: readonly [UnitId, ...UnitId[]];
  }
> {
  const spells: SpellRecord[] = [];
  const missingSpellIds: UnitId[] = [];
  for (const spellId of spellIds) {
    const spell = spellsById.get(spellId);
    if (spell === undefined) {
      missingSpellIds.push(spellId);
    } else {
      spells.push(spell);
    }
  }
  const firstMissingSpellId = missingSpellIds[0];
  return firstMissingSpellId === undefined
    ? Result.succeed(spells)
    : Result.fail({
        tag: "classSpellListCatalogJoinIssue",
        missingSpellIds: [firstMissingSpellId, ...missingSpellIds.slice(1)],
      });
}

type CatalogSpellPresentation = NonNullable<
  ReturnType<typeof battleActSpellPresentation>
>;
type CatalogSpellProcedure =
  CatalogSpellPresentation["invocation"]["procedure"];
type CatalogSpellId = CatalogSpellPresentation["invocation"]["spellId"];
type CatalogHoleKind = BattleHole["kind"];
type CatalogReplayResult =
  | {
      readonly tag: "resolved";
      readonly frontiers: readonly (readonly CatalogHoleKind[])[];
    }
  | {
      readonly tag: "invalid";
      readonly frontiers: readonly (readonly CatalogHoleKind[])[];
      readonly reason: Extract<
        ReturnType<typeof resolveBattleSubject>,
        { readonly tag: "invalid" }
      >["reason"];
      readonly message: string;
    }
  | {
      readonly tag: "unsupported";
      readonly frontiers: readonly (readonly CatalogHoleKind[])[];
    };

function catalogFrontierFills(input: {
  readonly acceptedFills: readonly BattleFill[];
  readonly holes: readonly BattleHole[];
  readonly procedure: CatalogSpellProcedure;
  readonly spellId: CatalogSpellId;
}): readonly BattleFill[] | undefined {
  const fills: BattleFill[] = [];
  const selectedTargetIds = [
    ...new Set(
      input.acceptedFills.flatMap((fill) =>
        fill.kind === "targetChoice"
          ? [fill.value]
          : fill.kind === "spellTargetList"
            ? fill.value.targetIds
            : fill.kind === "spellTargetAllocation"
              ? fill.value.allocations.map((allocation) => allocation.targetId)
              : [],
      ),
    ),
  ];
  const targetChoiceIsAvailable = input.holes.some(
    (hole) => hole.kind === "targetChoice",
  );
  for (const hole of input.holes) {
    if (hole.kind === "targetChoice") {
      const targetId = hole.choices[0] ?? firstTargetId;
      fills.push(
        hole.spellTargetSpatialFactRequest?.requiresKnownWillingTarget === true
          ? knownWillingSpellTargetFill(hole, input.spellId, casterId, targetId)
          : spellTargetFill(hole, input.spellId, casterId, targetId),
      );
      continue;
    }
    if (hole.kind === "objectTargetChoice") {
      if (targetChoiceIsAvailable) continue;
      if (input.procedure !== "objectLight") return undefined;
      fills.push(
        input.spellId === "light"
          ? spellObjectLightTargetFill({
              hole,
              spellId: input.spellId,
              casterId,
            })
          : spellTouchedObjectTargetFill({
              hole,
              spellId: input.spellId,
              casterId,
            }),
      );
      continue;
    }
    if (hole.kind === "spellTargetList") {
      const targetIds = [hole.choices[0] ?? firstTargetId];
      fills.push(
        hole.requiresKnownWillingTargets === true
          ? knownWillingSpellTargetListFill(
              hole,
              casterId,
              input.spellId,
              targetIds,
            )
          : spellTargetListFill(hole, casterId, input.spellId, targetIds),
      );
      continue;
    }
    if (hole.kind === "spellTargetAllocation") {
      fills.push(
        spellTargetAllocationFill(
          hole,
          [
            {
              targetId: hole.choices[0] ?? firstTargetId,
              count: hole.allocationCount,
            },
          ],
          casterId,
        ),
      );
      continue;
    }
    if (hole.kind === "damageTypeChoice") {
      const damageType = hole.choices[0];
      if (damageType === undefined) return undefined;
      fills.push(damageTypeChoiceFill(hole, damageType));
      continue;
    }
    if (hole.kind === "conditionChoice") {
      fills.push(spellConditionChoiceFill(hole, hole.choices[0]));
      continue;
    }
    if (hole.kind === "spellCurseChoice") {
      fills.push({
        kind: "spellCurseChoice",
        holeId: hole.holeId,
        value: hole.choices[0],
      });
      continue;
    }
    if (hole.kind === "spellShapeShiftFormChoice") {
      fills.push({
        kind: "spellShapeShiftFormChoice",
        holeId: hole.holeId,
        value: hole.choices[0].statBlockId,
      });
      continue;
    }
    if (hole.kind === "abilityChoice") {
      const ability = hole.choices[0];
      if (ability === undefined) return undefined;
      fills.push(abilityChoiceFill(hole, ability));
      continue;
    }
    if (hole.kind === "targetAbilityChoices") {
      const ability = hole.choices[0];
      if (ability === undefined) return undefined;
      fills.push(
        targetAbilityChoicesFill(hole, [
          {
            targetId: selectedTargetIds[0] ?? firstTargetId,
            ability,
          },
        ]),
      );
      continue;
    }
    if (hole.kind === "savingThrowOutcome") {
      if ("outcomeTargeting" in hole && hole.outcomeTargeting === "area") {
        const outcomes = [
          {
            targetId: firstTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ];
        const fill =
          input.procedure === "persistentAreaSaveCondition"
            ? greaseSavingThrowOutcomeFill(hole, outcomes)
            : input.procedure === "directionalPersistentArea"
              ? directionalPersistentAreaSavingThrowOutcomeFill(hole, outcomes)
              : undefined;
        if (fill === undefined) return undefined;
        fills.push(fill);
        continue;
      }
      fills.push(
        savingThrowOutcomeFill(
          hole,
          (selectedTargetIds.length === 0
            ? [firstTargetId]
            : selectedTargetIds
          ).map((targetId) => ({
            targetId,
            succeeded: false,
            withoutRoll: true as const,
          })),
        ),
      );
      continue;
    }
    if (hole.kind === "attackRoll") {
      fills.push(attackRollFill(hole, { total: 20, naturalD20: 15 }));
      continue;
    }
    if (hole.kind === "rolledDice") return undefined;
    if (hole.kind === "accompaniedTeleportation") {
      fills.push(accompaniedTeleportationFill(hole));
      continue;
    }
    if (hole.kind === "teleportDestination") {
      fills.push(teleportDestinationFill({ hole }));
      continue;
    }
    if (hole.kind === "selfTransformationModeChoice") {
      fills.push({
        kind: "selfTransformationModeChoice",
        holeId: hole.holeId,
        value: hole.choices[0],
      });
      continue;
    }
    if (hole.kind === "spellAreaChoice") {
      const fill =
        input.procedure === "persistentAreaSaveDamage"
          ? persistentAreaSaveDamageAreaFill(hole)
          : input.procedure === "persistentAreaTrait"
            ? persistentAreaTraitAreaFill(
                hole,
                battleAreaId("catalog-fog-cloud-area"),
              )
            : input.procedure === "persistentAreaSaveComposite"
              ? hole.area.kind === "pointOriginSphere"
                ? insectPlagueAreaFill(hole)
                : sleetStormAreaFill(hole)
              : input.procedure === "persistentAreaSaveConditionEscape"
                ? webAreaFill(hole)
                : input.procedure === "illusoryImage"
                  ? imageFill(hole)
                  : undefined;
      if (fill === undefined) return undefined;
      fills.push(fill);
      continue;
    }
    return undefined;
  }
  return fills;
}

function replayCatalogSpellAct(input: {
  readonly act: ReturnType<typeof discoverBattleActs>[number];
  readonly state: ReturnType<typeof startBattleSessionRight>["state"];
}): CatalogReplayResult {
  const presentation = battleActSpellPresentation(input.act);
  if (presentation === undefined) {
    throw new Error("Expected catalog spell presentation.");
  }
  const acceptedFills: BattleFill[] = [];
  const frontiers: (readonly CatalogHoleKind[])[] = [];
  for (
    let replayStep = 0;
    replayStep < CATALOG_REPLAY_FRONTIER_LIMIT;
    replayStep += 1
  ) {
    const result = resolveBattleSubject({
      state: input.state,
      subject: input.act.subject,
      fills: acceptedFills,
    });
    if (result.tag === "resolved") return { tag: "resolved", frontiers };
    if (result.tag === "invalid") {
      return {
        tag: "invalid",
        frontiers,
        reason: result.reason,
        message: result.message,
      };
    }
    const encodedEnvelope = Schema.encodeSync(
      BattleCheckpointFrontierEnvelopeSchema,
    )(battleCheckpointFrontierEnvelope(result.state));
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          encodedEnvelope,
        ),
      ),
    ).toBe(true);
    frontiers.push(
      battleResolutionHolesForTest(result).map((hole) => hole.kind),
    );
    const nextFills = catalogFrontierFills({
      acceptedFills,
      holes: battleResolutionHolesForTest(result),
      procedure: presentation.invocation.procedure,
      spellId: presentation.invocation.spellId,
    });
    if (nextFills === undefined) {
      return { tag: "unsupported", frontiers };
    }
    acceptedFills.push(...nextFills);
  }
  throw new Error(
    `Catalog spell replay exceeded ${CATALOG_REPLAY_FRONTIER_LIMIT} staged hole frontiers.`,
  );
}

function renderCatalogReplay(result: CatalogReplayResult): string {
  const renderedFrontiers = result.frontiers
    .map((frontier) => `[${frontier.join(", ")}]`)
    .join(" -> ");
  if (result.tag === "resolved") {
    return renderedFrontiers === ""
      ? "resolved"
      : `${renderedFrontiers} -> resolved`;
  }
  if (result.tag === "unsupported") {
    return `${renderedFrontiers} -> unsupported`;
  }
  return `${renderedFrontiers} -> invalid:${result.reason}:${result.message}`;
}

describe("spell cast hole frontier catalog", () => {
  test("reports every class-list spell missing from the Unit catalog", () => {
    expect(
      spellsInClassListOrder(
        [
          unitId("synthetic_missing_spell_a"),
          unitId("synthetic_missing_spell_b"),
        ],
        new Map<UnitId, SpellRecord>(),
      ),
    ).toEqual(
      Result.fail({
        tag: "classSpellListCatalogJoinIssue",
        missingSpellIds: [
          "synthetic_missing_spell_a",
          "synthetic_missing_spell_b",
        ],
      }),
    );
  });

  test("keeps the published Illusory Script definition outside Battle procedure admission", () => {
    const spell = unitLibrary.requireUnit("illusory_script");
    expect(spell).toMatchObject({
      kind: "spell",
      mechanics: { family: "written_illusion" },
    });
    if (spell.kind !== "spell") throw new Error("Expected a Spell Definition.");
    expect(inspectRegisteredSpellMechanicsForTest(spell)).toEqual({
      tag: "notBattleOwned",
      reason: { kind: "noMatchingBattleProcedure" },
    });
  });

  test("catalogs exact first frontiers and canonical replay outcomes across runtime-attached level 0-5 Wizard SRD loadouts", () => {
    const wizardSpellList = classSpellListForClassName({
      unitLibrary,
      className: "wizard",
    });
    expect(wizardSpellList).toBeDefined();
    if (wizardSpellList === undefined) {
      throw new Error("Expected the SRD Wizard spell list.");
    }
    const wizardSpells = unitLibrary
      .listUnits()
      .filter((unit): unit is SpellRecord => unit.kind === "spell");
    const wizardSpellsById = new Map(
      wizardSpells.map((spell) => [spell.id, spell]),
    );
    const completeCantripSpellJoin = spellsInClassListOrder(
      wizardSpellList.cantrips,
      wizardSpellsById,
    );
    const cantripSpellJoin = completeCantripSpellJoin;
    const completePreparedSpellJoin = spellsInClassListOrder(
      wizardSpellList.leveled
        .filter(({ spellLevel }) => spellLevel <= 5)
        .map(({ spellId }) => spellId),
      wizardSpellsById,
    );
    expect(completePreparedSpellJoin).toEqual(
      Result.fail({
        tag: "classSpellListCatalogJoinIssue",
        missingSpellIds: WIZARD_RUNTIME_DETACHED_PREPARED_SPELL_IDS,
      }),
    );
    const runtimeDetachedPreparedSpellIds = new Set<UnitId>(
      WIZARD_RUNTIME_DETACHED_PREPARED_SPELL_IDS,
    );
    const preparedSpellJoin = spellsInClassListOrder(
      wizardSpellList.leveled
        .filter(({ spellLevel }) => spellLevel <= 5)
        .map(({ spellId }) => spellId)
        .filter((spellId) => !runtimeDetachedPreparedSpellIds.has(spellId)),
      wizardSpellsById,
    );
    if (Result.isFailure(cantripSpellJoin)) {
      throw new Error(
        `Wizard cantrip catalog join failed: ${cantripSpellJoin.failure.missingSpellIds.join(", ")}.`,
      );
    }
    if (Result.isFailure(preparedSpellJoin)) {
      throw new Error(
        `Wizard prepared-spell catalog join failed: ${preparedSpellJoin.failure.missingSpellIds.join(", ")}.`,
      );
    }
    expect(
      cantripSpellJoin.success
        .filter(
          (spell) =>
            inspectRegisteredSpellMechanicsForTest(spell).tag !== "admitted",
        )
        .map(({ id }) => id),
    ).toEqual(WIZARD_RUNTIME_DETACHED_CANTRIP_IDS);
    const runtimeAttachedCantrips = cantripSpellJoin.success.filter(
      (spell) =>
        inspectRegisteredSpellMechanicsForTest(spell).tag === "admitted",
    );
    const runtimeAttachedPreparedSpells = preparedSpellJoin.success.filter(
      (spell) =>
        inspectRegisteredSpellMechanicsForTest(spell).tag === "admitted",
    );
    const cantripLoadouts = exactCapacityLoadouts(
      runtimeAttachedCantrips,
      WIZARD_CANTRIP_CAPACITY,
    );
    const preparedSpellLoadouts = exactCapacityLoadouts(
      runtimeAttachedPreparedSpells,
      WIZARD_PREPARED_SPELL_CAPACITY,
    );
    const loadoutCount = Math.max(
      cantripLoadouts.length,
      preparedSpellLoadouts.length,
    );
    const castByProcedureAndFrontier = new Map<
      string,
      {
        readonly act: ReturnType<typeof discoverBattleActs>[number];
        readonly state: ReturnType<typeof startBattleSessionRight>["state"];
      }
    >();
    const catalogCasts: {
      readonly act: ReturnType<typeof discoverBattleActs>[number];
      readonly discoveredFrontier: string;
      readonly state: ReturnType<typeof startBattleSessionRight>["state"];
    }[] = [];
    for (let loadoutIndex = 0; loadoutIndex < loadoutCount; loadoutIndex += 1) {
      const session = startBattleSessionRight({
        battleId: battleId(`spell-cast-hole-frontier-catalog-${loadoutIndex}`),
        combatants: [
          characterSeed({
            combatantId: casterId,
            displayName: "Catalog caster",
            initiative: 20,
            attack: null,
            classLevels: [{ className: "wizard", level: WIZARD_LEVEL }],
            spellcasting: {
              ...wizardSpellcasting({
                cantrips:
                  cantripLoadouts[loadoutIndex % cantripLoadouts.length],
                preparedSpells:
                  preparedSpellLoadouts[
                    loadoutIndex % preparedSpellLoadouts.length
                  ],
                spellSlots: WIZARD_SPELL_SLOTS,
              }),
              proficiencyBonus: proficiencyBonusForCharacterLevel(WIZARD_LEVEL),
            },
          }),
          statBlockCreatureInit({
            combatantId: firstTargetId,
            statBlockName: "First catalog target",
            initiative: 10,
          }),
          statBlockCreatureInit({
            combatantId: secondTargetId,
            statBlockName: "Second catalog target",
            initiative: 5,
          }),
        ],
      });
      for (const act of discoverBattleActs(session)) {
        if (
          (act.subject.tag !== "actionSpell" &&
            act.subject.tag !== "bonusActionSpell") ||
          act.subject.mode.tag !== "cast" ||
          act.initialHoles.length === 0
        ) {
          continue;
        }
        const presentation = battleActSpellPresentation(act);
        if (presentation === undefined) {
          throw new Error("Expected discovered spell presentation.");
        }
        const procedure = presentation.invocation.procedure;
        const discoveredFrontierKinds = act.initialHoles
          .map((hole) => hole.kind)
          .join(", ");
        const procedureAndFrontier = `${procedure}: [${discoveredFrontierKinds}]`;
        catalogCasts.push({
          act,
          discoveredFrontier: procedureAndFrontier,
          state: session.state,
        });
        if (!castByProcedureAndFrontier.has(procedureAndFrontier)) {
          castByProcedureAndFrontier.set(procedureAndFrontier, {
            act,
            state: session.state,
          });
        }
      }
    }

    const firstFrontiers = [...castByProcedureAndFrontier]
      .map(([discoveredFrontier, { act, state }]) => {
        const result = resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [],
        });
        expect(result, discoveredFrontier).toMatchObject({
          tag: "needsHoles",
        });
        if (result.tag !== "needsHoles") {
          throw new Error(
            `Expected ${discoveredFrontier} to return its hole frontier.`,
          );
        }
        expect(
          battleResolutionHolesForTest(result),
          discoveredFrontier,
        ).toEqual(
          act.initialHoles.slice(
            0,
            battleResolutionHolesForTest(result).length,
          ),
        );
        return `${discoveredFrontier} -> [${battleResolutionHolesForTest(result)
          .map((hole) => hole.kind)
          .join(", ")}]`;
      })
      .sort();

    expect(firstFrontiers).toMatchInlineSnapshot(`
      [
        "abilityD20TestRollModeSaveGate: [spellTargetList] -> [spellTargetList]",
        "accompaniedTeleportation: [accompaniedTeleportation] -> [accompaniedTeleportation]",
        "attackBurstSaveDamage: [targetChoice] -> [targetChoice]",
        "chainedSpellAttackDamage: [damageTypeChoice] -> [damageTypeChoice]",
        "chosenDamageResistance: [targetChoice, damageTypeChoice] -> [targetChoice]",
        "compositeTargetBuffWithAftermath: [targetChoice] -> [targetChoice]",
        "controlledVerticalSuspension: [targetChoice] -> [targetChoice]",
        "creatureSizeDecrease: [targetChoice] -> [targetChoice]",
        "creatureSizeIncrease: [targetChoice] -> [targetChoice]",
        "creatureTypeProtection: [targetChoice] -> [targetChoice]",
        "curseRemoval: [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice]",
        "directCondition: [spellTargetList] -> [spellTargetList]",
        "directionalPersistentArea: [savingThrowOutcome] -> [savingThrowOutcome]",
        "enclosingBarrier: [targetChoice] -> [targetChoice]",
        "fixedCostMovementReplacement: [spellTargetList] -> [spellTargetList]",
        "grantedAreaSaveDamageAction: [spellTargetList, damageTypeChoice] -> [spellTargetList]",
        "illusoryImage: [spellAreaChoice] -> [spellAreaChoice]",
        "magicalDarknessPointOrigin: [spellAreaChoice] -> [spellAreaChoice]",
        "meleeHitRetaliatoryDamage: [damageTypeChoice] -> [damageTypeChoice]",
        "mistCloudForm: [spellTargetList] -> [spellTargetList]",
        "mistCloudForm: [targetChoice] -> [targetChoice]",
        "movableLightManifestation: [movableLightPlacement] -> [movableLightPlacement]",
        "objectLight: [objectTargetChoice] -> [objectTargetChoice]",
        "ongoingSpellEnd: [ongoingSpellTargetChoice] -> [ongoingSpellTargetChoice]",
        "persistentAreaSaveComposite: [spellAreaChoice] -> [spellAreaChoice]",
        "persistentAreaSaveCondition: [savingThrowOutcome] -> [savingThrowOutcome]",
        "persistentAreaSaveConditionEscape: [spellAreaChoice] -> [spellAreaChoice]",
        "persistentAreaSaveDamage: [spellAreaChoice] -> [spellAreaChoice]",
        "persistentAreaTrait: [spellAreaChoice] -> [spellAreaChoice]",
        "persistentArmorEffect: [targetChoice] -> [targetChoice]",
        "repeatedDamageAllocation: [spellTargetAllocation] -> [spellTargetAllocation]",
        "rollModifier: [spellTargetList, targetAbilityChoices] -> [spellTargetList]",
        "rollModifier: [targetChoice, abilityChoice] -> [targetChoice]",
        "saveGatedAreaControl: [savingThrowOutcome] -> [savingThrowOutcome]",
        "saveGatedCondition: [savingThrowOutcome] -> [savingThrowOutcome]",
        "saveGatedCondition: [spellTargetList, conditionChoice] -> [spellTargetList]",
        "saveGatedCondition: [spellTargetList] -> [spellTargetList]",
        "saveGatedConditionWithRepeat: [spellTargetList] -> [spellTargetList]",
        "saveGatedCurse: [targetChoice] -> [targetChoice]",
        "saveGatedDamage: [savingThrowOutcome] -> [savingThrowOutcome]",
        "saveGatedDamage: [targetChoice] -> [targetChoice]",
        "saveGatedPhantasm: [targetChoice] -> [targetChoice]",
        "saveGatedRolledTurnBehavior: [savingThrowOutcome] -> [savingThrowOutcome]",
        "saveGatedTurnConstraintBundle: [savingThrowOutcome] -> [savingThrowOutcome]",
        "scalarBuff: [rolledDice] -> [rolledDice]",
        "scalarBuff: [spellTargetList] -> [spellTargetList]",
        "scalarBuff: [targetChoice] -> [targetChoice]",
        "selfTeleport: [teleportDestination] -> [teleportDestination]",
        "selfTransformationMode: [selfTransformationModeChoice] -> [selfTransformationModeChoice]",
        "spellAttackDamage: [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice]",
        "spellAttackDamage: [targetChoice] -> [targetChoice]",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice]",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice]",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice]",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice]",
        "stagedSaveCondition: [savingThrowOutcome] -> [savingThrowOutcome]",
        "weaponAttackDamageEnhancement: [weaponAttackDamageEnhancementTargetItem] -> [weaponAttackDamageEnhancementTargetItem]",
      ]
    `);

    const replays = catalogCasts.map((catalogCast) => ({
      discoveredFrontier: catalogCast.discoveredFrontier,
      result: replayCatalogSpellAct(catalogCast),
    }));
    expect(
      replays
        .filter(({ result }) => result.tag === "invalid")
        .map(({ discoveredFrontier, result }) => ({
          discoveredFrontier,
          result,
        })),
    ).toEqual([]);
    const outcomesByDiscoveredFrontier = new Map<string, Set<string>>();
    for (const { discoveredFrontier, result } of replays) {
      const outcomes = outcomesByDiscoveredFrontier.get(discoveredFrontier);
      const rendered = renderCatalogReplay(result);
      if (outcomes === undefined) {
        outcomesByDiscoveredFrontier.set(
          discoveredFrontier,
          new Set([rendered]),
        );
      } else {
        outcomes.add(rendered);
      }
    }
    const replayOutcomes = [...outcomesByDiscoveredFrontier]
      .map(
        ([discoveredFrontier, outcomes]) =>
          `${discoveredFrontier} => ${[...outcomes].sort().join(" | ")}`,
      )
      .sort();
    expect(replayOutcomes).toMatchInlineSnapshot(`
      [
        "abilityD20TestRollModeSaveGate: [spellTargetList] => [spellTargetList] -> [savingThrowOutcome] -> resolved",
        "accompaniedTeleportation: [accompaniedTeleportation] => [accompaniedTeleportation] -> resolved",
        "attackBurstSaveDamage: [targetChoice] => [targetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "chainedSpellAttackDamage: [damageTypeChoice] => [damageTypeChoice] -> [targetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "chosenDamageResistance: [targetChoice, damageTypeChoice] => [targetChoice] -> [damageTypeChoice] -> resolved",
        "compositeTargetBuffWithAftermath: [targetChoice] => [targetChoice] -> resolved",
        "controlledVerticalSuspension: [targetChoice] => [targetChoice] -> [controlledVerticalSuspensionInitialRise] -> unsupported",
        "creatureSizeDecrease: [targetChoice] => [targetChoice] -> resolved",
        "creatureSizeIncrease: [targetChoice] => [targetChoice] -> resolved",
        "creatureTypeProtection: [targetChoice] => [targetChoice] -> resolved",
        "curseRemoval: [targetChoice, objectTargetChoice] => [targetChoice, objectTargetChoice] -> resolved",
        "directCondition: [spellTargetList] => [spellTargetList] -> resolved",
        "directionalPersistentArea: [savingThrowOutcome] => [savingThrowOutcome] -> resolved",
        "enclosingBarrier: [targetChoice] => [targetChoice] -> resolved",
        "fixedCostMovementReplacement: [spellTargetList] => [spellTargetList] -> resolved",
        "grantedAreaSaveDamageAction: [spellTargetList, damageTypeChoice] => [spellTargetList] -> [damageTypeChoice] -> resolved",
        "illusoryImage: [spellAreaChoice] => [spellAreaChoice] -> resolved",
        "magicalDarknessPointOrigin: [spellAreaChoice] => [spellAreaChoice] -> unsupported",
        "meleeHitRetaliatoryDamage: [damageTypeChoice] => [damageTypeChoice] -> resolved",
        "mistCloudForm: [spellTargetList] => [spellTargetList] -> resolved",
        "mistCloudForm: [targetChoice] => [targetChoice] -> resolved",
        "movableLightManifestation: [movableLightPlacement] => [movableLightPlacement] -> unsupported",
        "objectLight: [objectTargetChoice] => [objectTargetChoice] -> resolved",
        "ongoingSpellEnd: [ongoingSpellTargetChoice] => [ongoingSpellTargetChoice] -> unsupported",
        "persistentAreaSaveComposite: [spellAreaChoice] => [spellAreaChoice] -> resolved",
        "persistentAreaSaveCondition: [savingThrowOutcome] => [savingThrowOutcome] -> resolved",
        "persistentAreaSaveConditionEscape: [spellAreaChoice] => [spellAreaChoice] -> resolved",
        "persistentAreaSaveDamage: [spellAreaChoice] => [spellAreaChoice] -> resolved",
        "persistentAreaTrait: [spellAreaChoice] => [spellAreaChoice] -> resolved",
        "persistentArmorEffect: [targetChoice] => [targetChoice] -> resolved",
        "repeatedDamageAllocation: [spellTargetAllocation] => [spellTargetAllocation] -> [rolledDice] -> unsupported",
        "rollModifier: [spellTargetList, targetAbilityChoices] => [spellTargetList] -> [targetAbilityChoices] -> resolved",
        "rollModifier: [targetChoice, abilityChoice] => [targetChoice] -> [abilityChoice] -> resolved",
        "saveGatedAreaControl: [savingThrowOutcome] => [savingThrowOutcome] -> unsupported",
        "saveGatedCondition: [savingThrowOutcome] => [savingThrowOutcome] -> unsupported",
        "saveGatedCondition: [spellTargetList, conditionChoice] => [spellTargetList] -> [conditionChoice] -> [savingThrowOutcome] -> resolved",
        "saveGatedCondition: [spellTargetList] => [spellTargetList] -> [savingThrowOutcome] -> resolved",
        "saveGatedConditionWithRepeat: [spellTargetList] => [spellTargetList] -> [savingThrowOutcome] -> resolved",
        "saveGatedCurse: [targetChoice] => [targetChoice] -> [savingThrowOutcome] -> [spellCurseChoice] -> resolved",
        "saveGatedDamage: [savingThrowOutcome] => [savingThrowOutcome] -> unsupported",
        "saveGatedDamage: [targetChoice] => [targetChoice] -> [savingThrowOutcome] -> [rolledDice] -> unsupported",
        "saveGatedPhantasm: [targetChoice] => [targetChoice] -> [savingThrowOutcome] -> resolved",
        "saveGatedRolledTurnBehavior: [savingThrowOutcome] => [savingThrowOutcome] -> unsupported",
        "saveGatedTurnConstraintBundle: [savingThrowOutcome] => [savingThrowOutcome] -> unsupported",
        "scalarBuff: [rolledDice] => [rolledDice] -> unsupported",
        "scalarBuff: [spellTargetList] => [spellTargetList] -> resolved",
        "scalarBuff: [targetChoice] => [targetChoice] -> resolved",
        "selfTeleport: [teleportDestination] => [teleportDestination] -> resolved",
        "selfTransformationMode: [selfTransformationModeChoice] => [selfTransformationModeChoice] -> resolved",
        "spellAttackDamage: [targetChoice, objectTargetChoice] => [targetChoice, objectTargetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "spellAttackDamage: [targetChoice] => [targetChoice] -> [attackRoll] -> [interruptDecision] -> unsupported | [targetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] => [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] => [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] => [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "spellAttackSequence: [targetChoice, objectTargetChoice, targetChoice, objectTargetChoice, targetChoice, objectTargetChoice] => [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [targetChoice, objectTargetChoice] -> [attackRoll] -> [rolledDice] -> unsupported",
        "stagedSaveCondition: [savingThrowOutcome] => [savingThrowOutcome] -> unsupported",
        "weaponAttackDamageEnhancement: [weaponAttackDamageEnhancementTargetItem] => [weaponAttackDamageEnhancementTargetItem] -> unsupported",
      ]
    `);
  }, 120_000);
});
