/* eslint-disable max-lines */
import {
  type BattleCreatureInit,
  type BattleHole,
  battleId,
  battleInitializationIssueMessage,
  battleObjectId,
  type BattleObjectIgnitionOutcome,
  type BattleRuntimeContext,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
  type BattleSavingThrowOutcome,
  type BattleState,
  characterId,
  type CombatantId,
  combatantId,
  endBattleRuntimeTurn,
  initiativeScore,
  resolveBattleRuntimeInterrupt,
  resolveBattleRuntimeSubject,
  snapshotBattle,
  startBattle
} from "@dnd/battle-runtime"
import { attackBonus, Hp, movementFeet, PositiveInteger, proficiencyBonus } from "@dnd/shared/types"
import { abilityModifier, defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra"
import type { SpellRecord } from "@dnd/surface/surface/types"
import { buildUnitCatalog, srdUnitCollection } from "@dnd/surface/surface/unit-catalog"
import { Result } from "effect"

import {
  counterspellDecision,
  counterspellSavingThrowOutcomeFill,
  counterspellTriggerFact,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  declineInterruptDecision,
  fireballSavingThrowOutcomeFill,
  interruptDecisionFill,
  requireActionSpellAct,
  requireCounterspellChoice,
  requireCounterspellProcedureRef,
  requireHole,
  requireNeedsHoles,
  requireNeedsReaction,
  requireResultHole,
  shatterSavingThrowOutcomeFill,
  spellCastReactionFactsFill
} from "./wizard-battle-demo-runtime.ts"

const fireballUnitId = "fireball"
const counterspellUnitId = "counterspell"
const shatterUnitId = "shatter"
const fireballSlotLevel = 3
const counterspellSlotLevel = 3
const shatterSlotLevel = 2
const counterspellRangeFeet = 60
const wizardWalkFeet = 30
const wizardHp = 50
const unarmedStrikeAttackBonus = 2
const wizardSpellcastingAbilityModifier = 4
const wizardProficiencyBonus = 3
const fireballAreaRadiusFeet = 20
const shatterAreaRadiusFeet = 10
const deathSaveSuccessThreshold = 10
const wizardLevelThreeSlotCount = 2
const bufoLevelThreeSlotCount = 3
const wizardLevelThreeSlots = PositiveInteger(wizardLevelThreeSlotCount)
const bufoLevelThreeSlots = PositiveInteger(bufoLevelThreeSlotCount)
const scriptedDamageDie = {
  fireballHigh: 4,
  fireballLow: 3,
  shatterHigh: 5,
  shatterLow: 4
} as const
const fireballDamageRollResults = [
  scriptedDamageDie.fireballHigh,
  scriptedDamageDie.fireballHigh,
  scriptedDamageDie.fireballHigh,
  scriptedDamageDie.fireballHigh,
  scriptedDamageDie.fireballLow,
  scriptedDamageDie.fireballLow,
  scriptedDamageDie.fireballLow,
  scriptedDamageDie.fireballLow
] as const
const shatterDamageRollResults = [
  scriptedDamageDie.shatterHigh,
  scriptedDamageDie.shatterHigh,
  scriptedDamageDie.shatterLow
] as const
const laserWizardId = combatantId("A")
const forestWizardId = combatantId("B")
const bufoId = combatantId("C")
const mudScampId = combatantId("D")
const grayElfId = combatantId("E")
const ritualWizardId = combatantId("F")
const dryTapestryId = battleObjectId("wizard-demo-dry-tapestry")

export type BattleGridPosition = {
  readonly row: number
  readonly col: number
}

export type WizardBattleSprite = {
  readonly url: string
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly imgW: number
  readonly imgH: number
  readonly scale?: number
}

export type WizardBattleCombatantMeta = {
  readonly name: string
  readonly team: "blue" | "red"
  readonly gridPosition: BattleGridPosition
  readonly sprite: WizardBattleSprite
  readonly preparedSpellIds: ReadonlyArray<string>
}

export type WizardBattleDemoMeta = {
  readonly combatants: Readonly<Partial<Record<string, WizardBattleCombatantMeta>>>
  readonly objectNames: Readonly<Partial<Record<string, string>>>
}

export type WizardBattleDemoCue = {
  readonly spell?: {
    readonly name: "Fireball" | "Counterspell" | "Shatter"
    readonly casterId: CombatantId
    readonly targetId?: CombatantId
    readonly areaCenter?: BattleGridPosition
    readonly areaRadiusFeet?: number
    readonly color: string
  }
  readonly reactingId?: CombatantId
  readonly damagedCombatantIds?: ReadonlyArray<CombatantId>
  readonly labels?: ReadonlyArray<{
    readonly combatantId: CombatantId
    readonly text: string
    readonly tone: "positive" | "negative"
  }>
  readonly objectIgnitions?: ReadonlyArray<BattleObjectIgnitionOutcome>
}

export type WizardBattleDemoStep = {
  readonly title: string
  readonly detail: string
  readonly session: BattleRuntimeSession
  readonly cue: WizardBattleDemoCue
}

type WizardBattleDemo = {
  readonly steps: readonly [WizardBattleDemoStep, ...Array<WizardBattleDemoStep>]
  readonly objectIgnitions: ReadonlyArray<BattleObjectIgnitionOutcome>
}

type WizardBattleCombatantSpec = {
  readonly combatantId: CombatantId
  readonly name: string
  readonly team: "blue" | "red"
  readonly initiative: number
  readonly preparedSpellIds: ReadonlyArray<WizardBattleSpellId>
  readonly levelTwoSlots: number
  readonly levelThreeSlots: PositiveInteger
  readonly gridPosition: BattleGridPosition
  readonly spriteFile: number
}

type WizardBattleSpellId = typeof fireballUnitId | typeof counterspellUnitId | typeof shatterUnitId

type CounterspellChainLink = {
  readonly reactorId: CombatantId
  readonly interruptedCasterId: CombatantId
  readonly waitingDetail: string
  readonly castDetail: string
}

type ReadonlyNonEmptyArray<T> = readonly [T, ...ReadonlyArray<T>]

type SpellSaveOutcome = {
  readonly targetId: CombatantId
  readonly succeeded: boolean
  readonly label: string
  readonly detail: string
}

type AreaSpellDefinition =
  | {
      readonly kind: "fireball"
      readonly id: typeof fireballUnitId
      readonly name: "Fireball"
      readonly slotLevel: typeof fireballSlotLevel
      readonly areaRadiusFeet: typeof fireballAreaRadiusFeet
      readonly color: "#f97316"
      readonly damageRollResults: typeof fireballDamageRollResults
    }
  | {
      readonly kind: "shatter"
      readonly id: typeof shatterUnitId
      readonly name: "Shatter"
      readonly slotLevel: typeof shatterSlotLevel
      readonly areaRadiusFeet: typeof shatterAreaRadiusFeet
      readonly color: "#38bdf8"
      readonly damageRollResults: typeof shatterDamageRollResults
    }

type SpellCastReactionPlan =
  | { readonly kind: "none" }
  | {
      readonly kind: "counterspellChain"
      readonly chain: ReadonlyNonEmptyArray<CounterspellChainLink>
    }
  | {
      readonly kind: "declinedCounterspell"
      readonly reactorId: CombatantId
      readonly detail: string
    }

type AreaSpellPlan = {
  readonly spell: AreaSpellDefinition
  readonly casterId: CombatantId
  readonly title: string
  readonly detail: string
  readonly areaCenter: BattleGridPosition
  readonly outcomes: ReadonlyNonEmptyArray<SpellSaveOutcome>
  readonly reaction: SpellCastReactionPlan
}

type WizardBattleDamageSummaryOutcomes = ReadonlyNonEmptyArray<
  Pick<AreaSpellPlan["outcomes"][number], "targetId" | "succeeded">
>

type WizardBattleDemoBuilder = {
  readonly session: BattleRuntimeSession
  readonly startedTurnActorId: CombatantId | undefined
  readonly steps: ReadonlyArray<WizardBattleDemoStep>
  readonly objectIgnitions: ReadonlyArray<BattleObjectIgnitionOutcome>
}

type WizardBattleDemoTransition<T> = {
  readonly builder: WizardBattleDemoBuilder
  readonly value: T
}

type WizardBattleDemoOperation = (builder: WizardBattleDemoBuilder) => WizardBattleDemoBuilder

const WIZARD_BATTLE_DEMO_COMBATANTS = [
  {
    combatantId: laserWizardId,
    name: "Laser Wizard",
    team: "blue",
    initiative: 20,
    preparedSpellIds: [fireballUnitId],
    levelTwoSlots: 0,
    levelThreeSlots: wizardLevelThreeSlots,
    gridPosition: { row: 3, col: 2 },
    spriteFile: 5
  },
  {
    combatantId: mudScampId,
    name: "Mud Scamp",
    team: "red",
    initiative: 18,
    preparedSpellIds: [fireballUnitId],
    levelTwoSlots: 0,
    levelThreeSlots: wizardLevelThreeSlots,
    gridPosition: { row: 3, col: 8 },
    spriteFile: 4
  },
  {
    combatantId: forestWizardId,
    name: "Forest Wizard",
    team: "blue",
    initiative: 16,
    preparedSpellIds: [fireballUnitId, counterspellUnitId],
    levelTwoSlots: 0,
    levelThreeSlots: wizardLevelThreeSlots,
    gridPosition: { row: 5, col: 2 },
    spriteFile: 1
  },
  {
    combatantId: grayElfId,
    name: "Gray Elf",
    team: "red",
    initiative: 14,
    preparedSpellIds: [shatterUnitId, counterspellUnitId],
    levelTwoSlots: 2,
    levelThreeSlots: wizardLevelThreeSlots,
    gridPosition: { row: 5, col: 8 },
    spriteFile: 2
  },
  {
    combatantId: bufoId,
    name: "Bufo",
    team: "blue",
    initiative: 12,
    preparedSpellIds: [fireballUnitId, counterspellUnitId],
    levelTwoSlots: 0,
    levelThreeSlots: bufoLevelThreeSlots,
    gridPosition: { row: 7, col: 2 },
    spriteFile: 3
  },
  {
    combatantId: ritualWizardId,
    name: "Ritual Wizard",
    team: "red",
    initiative: 10,
    preparedSpellIds: [fireballUnitId, counterspellUnitId],
    levelTwoSlots: 0,
    levelThreeSlots: wizardLevelThreeSlots,
    gridPosition: { row: 7, col: 8 },
    spriteFile: 6
  }
] as const satisfies ReadonlyArray<WizardBattleCombatantSpec>

const counterspellChain = [
  {
    reactorId: grayElfId,
    interruptedCasterId: laserWizardId,
    waitingDetail: "Gray Elf can see Laser Wizard casting Fireball.",
    castDetail: "Gray Elf casts Counterspell at Laser Wizard's Fireball."
  },
  {
    reactorId: forestWizardId,
    interruptedCasterId: grayElfId,
    waitingDetail: "Forest Wizard can see Gray Elf casting Counterspell.",
    castDetail: "Forest Wizard answers Gray Elf's Counterspell."
  },
  {
    reactorId: ritualWizardId,
    interruptedCasterId: forestWizardId,
    waitingDetail: "Ritual Wizard can see Forest Wizard casting Counterspell.",
    castDetail: "Ritual Wizard tries to break Forest Wizard's Counterspell."
  },
  {
    reactorId: bufoId,
    interruptedCasterId: ritualWizardId,
    waitingDetail: "Bufo can see Ritual Wizard casting Counterspell.",
    castDetail: "Bufo counters Ritual Wizard, clearing the way for Fireball."
  }
] as const satisfies ReadonlyNonEmptyArray<CounterspellChainLink>

const fireballSpellDefinition = {
  kind: "fireball",
  id: fireballUnitId,
  name: "Fireball",
  slotLevel: fireballSlotLevel,
  areaRadiusFeet: fireballAreaRadiusFeet,
  color: "#f97316",
  damageRollResults: fireballDamageRollResults
} as const satisfies AreaSpellDefinition

const shatterSpellDefinition = {
  kind: "shatter",
  id: shatterUnitId,
  name: "Shatter",
  slotLevel: shatterSlotLevel,
  areaRadiusFeet: shatterAreaRadiusFeet,
  color: "#38bdf8",
  damageRollResults: shatterDamageRollResults
} as const satisfies AreaSpellDefinition

const unitCatalog = requireUnitCatalog()
const demo = requireWizardBattleDemo()

export const WIZARD_BATTLE_DEMO_META: WizardBattleDemoMeta = {
  combatants: Object.fromEntries(
    WIZARD_BATTLE_DEMO_COMBATANTS.map((combatant) => [
      combatant.combatantId,
      {
        name: combatant.name,
        team: combatant.team,
        gridPosition: combatant.gridPosition,
        sprite: wizardSprite(combatant.spriteFile),
        preparedSpellIds: combatant.preparedSpellIds
      }
    ])
  ),
  objectNames: {
    [dryTapestryId]: "Dry tapestry"
  }
}

export const WIZARD_BATTLE_DEMO_STEPS = demo.steps
export const WIZARD_BATTLE_DEMO_STATE: BattleState = lastStep(WIZARD_BATTLE_DEMO_STEPS).session.state
export const WIZARD_BATTLE_DEMO_OBJECT_IGNITIONS = demo.objectIgnitions

function wizardSprite(file: number): WizardBattleSprite {
  return {
    url: `/sprites/${file}.png`,
    x: 0,
    y: 0,
    w: 64,
    h: 64,
    imgW: 384,
    imgH: 448,
    scale: 1.8
  }
}

function lastStep(steps: readonly [WizardBattleDemoStep, ...Array<WizardBattleDemoStep>]): WizardBattleDemoStep {
  return steps[steps.length - 1]
}

export function wizardBattleCombatantDisplayName(combatantId: CombatantId): string {
  const combatant = WIZARD_BATTLE_DEMO_COMBATANTS.find((candidate) => candidate.combatantId === combatantId)
  return combatant?.name ?? String(combatantId)
}

function requireUnitCatalog() {
  const result = buildUnitCatalog({ collections: [srdUnitCollection] })
  /* v8 ignore next -- @preserve -- the checked-in SRD collection is validated by the catalog tests */
  if (result.tag !== "ok") {
    throw new Error("Wizard battle demo SRD Unit catalog is invalid.")
  }
  return result.catalog
}

function requireSpellRecord(unitId: string): SpellRecord {
  const unit = unitCatalog.requireUnit(unitId)
  /* v8 ignore next -- @preserve -- these ids are selected from the fixture's typed spell constants */
  if (unit.kind !== "spell") {
    throw new Error(`Wizard battle demo Unit is not a spell: ${unitId}`)
  }
  return unit
}

function requireWizardBattleDemo(): WizardBattleDemo {
  const fireball = requireSpellRecord(fireballUnitId)
  const counterspell = requireSpellRecord(counterspellUnitId)
  const shatter = requireSpellRecord(shatterUnitId)
  const initialSession = requireInitialSession({
    [counterspellUnitId]: counterspell,
    [fireballUnitId]: fireball,
    [shatterUnitId]: shatter
  })
  const initialBuilder: WizardBattleDemoBuilder = {
    session: initialSession,
    startedTurnActorId: undefined,
    steps: [],
    objectIgnitions: []
  }
  const operations: ReadonlyArray<WizardBattleDemoOperation> = [
    (builder) =>
      pushStep(builder, {
        title: "Battle joined",
        detail: "Six wizards hold formation across the chamber.",
        cue: {}
      }),
    (builder) => castAreaSpell(builder, openingFireballPlan()),
    (builder) => passCurrentTurn(builder, laserWizardId, "Laser Wizard ends the opening turn."),
    (builder) => castAreaSpell(builder, mudScampFireballPlan()),
    (builder) => passCurrentTurn(builder, mudScampId, "Mud Scamp ends the answering turn."),
    (builder) => passCurrentTurn(builder, forestWizardId, "Forest Wizard keeps position after the first exchange."),
    (builder) => castAreaSpell(builder, grayElfFirstShatterPlan()),
    (builder) => passCurrentTurn(builder, grayElfId, "Gray Elf leaves the blue line ringing."),
    (builder) => passCurrentTurn(builder, bufoId, "Bufo holds the last blue reaction for the next Fireball."),
    (builder) => passCurrentTurn(builder, ritualWizardId, "Ritual Wizard waits behind the red line."),
    (builder) => castAreaSpell(builder, secondLaserFireballPlan()),
    (builder) =>
      passCurrentTurn(builder, laserWizardId, "Laser Wizard's second Fireball drops Mud Scamp and Ritual Wizard.", {
        roll: 5,
        targetId: mudScampId
      }),
    (builder) => passCurrentTurn(builder, mudScampId, "Mud Scamp is dying and cannot act."),
    (builder) => passCurrentTurn(builder, forestWizardId, "Forest Wizard is battered but still on his feet."),
    (builder) => castAreaSpell(builder, grayElfSecondShatterPlan()),
    (builder) => passCurrentTurn(builder, grayElfId, "Gray Elf's second Shatter knocks Forest Wizard out."),
    (builder) => castAreaSpell(builder, bufoFireballPlan()),
    (builder) =>
      passCurrentTurn(builder, bufoId, "Bufo ends the last damaging turn.", {
        roll: 5,
        targetId: ritualWizardId
      }),
    (builder) => passCurrentTurn(builder, ritualWizardId, "Ritual Wizard is dying and cannot act."),
    (builder) =>
      passCurrentTurn(builder, laserWizardId, "Laser Wizard survives at the edge of the blast pattern.", {
        roll: 4,
        targetId: mudScampId
      }),
    (builder) => startCurrentTurnWithDeathSave(builder, { roll: 12, targetId: forestWizardId }),
    (builder) =>
      passCurrentTurn(builder, forestWizardId, "Forest Wizard clings to life.", {
        roll: 8,
        targetId: grayElfId
      }),
    (builder) => passCurrentTurn(builder, grayElfId, "Gray Elf starts making death saving throws."),
    (builder) =>
      passCurrentTurn(builder, bufoId, "Bufo keeps the field while the others bleed out.", {
        roll: 14,
        targetId: ritualWizardId
      }),
    (builder) => passCurrentTurn(builder, ritualWizardId, "Ritual Wizard has two failures and one success."),
    (builder) =>
      passCurrentTurn(builder, laserWizardId, "Laser Wizard passes again, and dead Mud Scamp's turn passes.", {
        roll: 1,
        targetId: forestWizardId
      }),
    (builder) =>
      passCurrentTurn(builder, forestWizardId, "Forest Wizard rolls a natural 1 and takes two failures.", {
        roll: 15,
        targetId: grayElfId
      }),
    (builder) => passCurrentTurn(builder, grayElfId, "Gray Elf balances a success against a failure."),
    (builder) =>
      passCurrentTurn(builder, bufoId, "Bufo lets the round advance.", {
        roll: 11,
        targetId: ritualWizardId
      }),
    (builder) => passCurrentTurn(builder, ritualWizardId, "Ritual Wizard is one success away from stability."),
    (builder) =>
      passCurrentTurn(builder, laserWizardId, "Laser Wizard passes while the field collapses.", {
        roll: 3,
        targetId: forestWizardId
      }),
    (builder) => startCurrentTurnWithDeathSave(builder, { roll: 14, targetId: grayElfId }),
    (builder) => passCurrentTurn(builder, grayElfId, "Gray Elf reaches two death save successes."),
    (builder) =>
      passCurrentTurn(builder, bufoId, "Bufo watches Ritual Wizard's last death save.", {
        roll: 15,
        targetId: ritualWizardId
      }),
    (builder) => passCurrentTurn(builder, ritualWizardId, "Ritual Wizard becomes stable."),
    (builder) =>
      passCurrentTurn(builder, laserWizardId, "Laser Wizard passes the final active turn, past the dead.", {
        roll: 12,
        targetId: grayElfId
      })
  ]
  const builder = operations.reduce((state, operation) => operation(state), initialBuilder)

  return {
    steps: requireNonEmptySteps(builder.steps),
    objectIgnitions: builder.objectIgnitions
  }
}

function openingFireballPlan(): AreaSpellPlan {
  return fireballPlan({
    casterId: laserWizardId,
    title: "Fireball",
    detail: "Laser Wizard casts Fireball into the opposing line.",
    areaCenter: { row: 5, col: 8 },
    reaction: { kind: "counterspellChain", chain: counterspellChain },
    outcomes: [
      { targetId: mudScampId, succeeded: false, label: "-28", detail: "Mud Scamp fails the Dexterity save." },
      { targetId: grayElfId, succeeded: true, label: "-14", detail: "Gray Elf succeeds and takes half damage." },
      { targetId: ritualWizardId, succeeded: false, label: "-28", detail: "Ritual Wizard fails the Dexterity save." }
    ]
  })
}

function mudScampFireballPlan(): AreaSpellPlan {
  return fireballPlan({
    casterId: mudScampId,
    title: "Fireball",
    detail: "Mud Scamp answers with Fireball into the blue line.",
    areaCenter: { row: 5, col: 2 },
    outcomes: [
      {
        targetId: laserWizardId,
        succeeded: true,
        label: "-14",
        detail: "Laser Wizard succeeds and takes half damage."
      },
      { targetId: forestWizardId, succeeded: false, label: "-28", detail: "Forest Wizard fails the Dexterity save." },
      { targetId: bufoId, succeeded: false, label: "-28", detail: "Bufo fails the Dexterity save." }
    ]
  })
}

function grayElfFirstShatterPlan(): AreaSpellPlan {
  return shatterPlan({
    title: "Shatter",
    detail: "Gray Elf catches Laser Wizard and Forest Wizard in Shatter.",
    reaction: {
      kind: "declinedCounterspell",
      reactorId: forestWizardId,
      detail: "Forest Wizard can answer with Counterspell but holds the slot for the next Fireball."
    },
    outcomes: [
      { targetId: laserWizardId, succeeded: false, label: "-14", detail: "Laser Wizard fails the Constitution save." },
      { targetId: forestWizardId, succeeded: false, label: "-14", detail: "Forest Wizard fails the Constitution save." }
    ]
  })
}

function secondLaserFireballPlan(): AreaSpellPlan {
  return fireballPlan({
    casterId: laserWizardId,
    title: "Fireball",
    detail: "Laser Wizard spends another slot on the red line.",
    areaCenter: { row: 5, col: 8 },
    reaction: { kind: "counterspellChain", chain: counterspellChain },
    outcomes: [
      { targetId: mudScampId, succeeded: false, label: "0 HP", detail: "Mud Scamp fails and drops to 0 HP." },
      { targetId: grayElfId, succeeded: true, label: "-14", detail: "Gray Elf succeeds and takes half damage." },
      { targetId: ritualWizardId, succeeded: false, label: "0 HP", detail: "Ritual Wizard fails and drops to 0 HP." }
    ]
  })
}

function grayElfSecondShatterPlan(): AreaSpellPlan {
  return shatterPlan({
    title: "Shatter",
    detail: "Gray Elf casts Shatter again at the wounded blue wizards.",
    outcomes: [
      { targetId: laserWizardId, succeeded: false, label: "-14", detail: "Laser Wizard fails and barely stays up." },
      { targetId: forestWizardId, succeeded: false, label: "0 HP", detail: "Forest Wizard fails and drops to 0 HP." }
    ]
  })
}

function bufoFireballPlan(): AreaSpellPlan {
  return fireballPlan({
    casterId: bufoId,
    title: "Fireball",
    detail: "Bufo launches the last Fireball into the red line.",
    areaCenter: { row: 5, col: 8 },
    outcomes: [
      { targetId: mudScampId, succeeded: false, label: "+1 fail", detail: "Mud Scamp is unconscious and fails." },
      { targetId: grayElfId, succeeded: false, label: "0 HP", detail: "Gray Elf fails and drops to 0 HP." },
      {
        targetId: ritualWizardId,
        succeeded: false,
        label: "+1 fail",
        detail: "Ritual Wizard is unconscious and fails."
      }
    ]
  })
}

function fireballPlan(
  input: Pick<AreaSpellPlan, "areaCenter" | "casterId" | "detail" | "outcomes" | "title"> & {
    readonly reaction?: SpellCastReactionPlan
  }
): AreaSpellPlan {
  return {
    ...input,
    reaction: input.reaction ?? { kind: "none" },
    spell: fireballSpellDefinition
  }
}

function shatterPlan(
  input: Pick<AreaSpellPlan, "detail" | "outcomes" | "title"> & {
    readonly reaction?: SpellCastReactionPlan
  }
): AreaSpellPlan {
  return {
    ...input,
    areaCenter: { row: 4, col: 2 },
    casterId: grayElfId,
    reaction: input.reaction ?? { kind: "none" },
    spell: shatterSpellDefinition
  }
}

function castAreaSpell(builder: WizardBattleDemoBuilder, plan: AreaSpellPlan): WizardBattleDemoBuilder {
  let nextBuilder = ensureTurnStarted(builder, plan.casterId)
  requireCurrentActor(nextBuilder.session.state, plan.casterId)
  const act = requireActionSpellAct(nextBuilder.session, plan.spell.id, plan.spell.slotLevel)
  nextBuilder = pushStep(nextBuilder, {
    title: plan.title,
    detail: plan.detail,
    cue: { spell: spellCue(plan) }
  })
  nextBuilder = pushStep(nextBuilder, {
    title: "Reaction facts",
    detail: counterspellFactsDetail(plan),
    cue: { spell: spellCue(plan) }
  })

  const pending = resolveBattleRuntimeSubject({
    session: nextBuilder.session,
    subject: act.subject,
    fills: [spellCastReactionFactsFill(counterspellFactsForPlan(nextBuilder.session.context, plan))]
  })
  const spellWindow = resolveSpellCastWindows(nextBuilder, plan, pending)
  nextBuilder = spellWindow.builder
  const spellReady = spellWindow.value

  nextBuilder = pushStep(nextBuilder, {
    title: "Area selected",
    detail: `${plan.spell.name} catches ${plan.outcomes.map((outcome) => wizardBattleCombatantDisplayName(outcome.targetId)).join(", ")}.`,
    session: spellReady.session,
    cue: { spell: spellCue(plan) }
  })
  nextBuilder = pushStep(nextBuilder, {
    title: `${plan.spell.name} saves`,
    detail: `${plan.spell.name} asks the table for affected creatures and Saving Throw outcomes.`,
    session: spellReady.session,
    cue: { spell: spellCue(plan) }
  })

  for (const outcome of plan.outcomes) {
    nextBuilder = pushStep(nextBuilder, {
      title: "Saving throw",
      detail: outcome.detail,
      session: spellReady.session,
      cue: {
        spell: spellCue(plan),
        labels: [
          {
            combatantId: outcome.targetId,
            text: outcome.succeeded ? "Save" : "Fail",
            tone: outcome.succeeded ? "positive" : "negative"
          }
        ]
      }
    })
  }

  const savingThrow = requireResultHole(spellReady, "savingThrowOutcome")
  const saveFill = savingThrowFillForPlan(savingThrow, plan)
  const damageRoll = requireResultHole(
    resolveBattleRuntimeSubject({
      session: spellReady.session,
      subject: act.subject,
      fills: [saveFill]
    }),
    "rolledDice"
  )
  nextBuilder = pushStep(nextBuilder, {
    title: "Damage roll",
    detail: `${plan.spell.name} rolls ${plan.spell.damageRollResults.join(" + ")}.`,
    session: spellReady.session,
    cue: { spell: spellCue(plan) }
  })

  const resolved = resolveBattleRuntimeSubject({
    session: spellReady.session,
    subject: act.subject,
    fills: [saveFill, damageRollFillWithGroups(damageRoll, [plan.spell.damageRollResults])]
  })
  /* v8 ignore next -- @preserve -- the fixture supplies every hole exposed by the preceding resolution */
  if (resolved.tag !== "resolved") {
    throw new Error(`Expected ${plan.spell.name} to resolve, got ${resolved.tag}.`)
  }
  nextBuilder = {
    ...nextBuilder,
    session: resolved.session,
    objectIgnitions: [...nextBuilder.objectIgnitions, ...(resolved.objectIgnitions ?? [])]
  }

  return pushStep(nextBuilder, {
    title: "Damage",
    detail: damageSummary(plan),
    cue: {
      spell: spellCue(plan),
      damagedCombatantIds: plan.outcomes.map((outcome) => outcome.targetId),
      labels: plan.outcomes.map((outcome) => ({
        combatantId: outcome.targetId,
        text: outcome.label,
        tone: outcome.succeeded ? "positive" : "negative"
      })),
      objectIgnitions: resolved.objectIgnitions ?? []
    }
  })
}

function resolveSpellCastWindows(
  builder: WizardBattleDemoBuilder,
  plan: AreaSpellPlan,
  result: BattleRuntimeResolutionResult
): WizardBattleDemoTransition<Extract<BattleRuntimeResolutionResult, { readonly tag: "needsHoles" }>> {
  if (plan.reaction.kind === "counterspellChain") {
    return resolveCounterspellChain(builder, plan, result, plan.reaction.chain)
  }
  if (plan.reaction.kind === "declinedCounterspell") {
    return resolveDeclinedCounterspell(builder, plan, result, plan.reaction)
  }
  const noReaction: Extract<SpellCastReactionPlan, { readonly kind: "none" }> = plan.reaction
  void noReaction
  requireNeedsHoles(result, `Expected ${plan.spell.name} holes.`)
  return { builder, value: result }
}

function resolveCounterspellChain(
  builder: WizardBattleDemoBuilder,
  plan: AreaSpellPlan,
  result: BattleRuntimeResolutionResult,
  chain: ReadonlyNonEmptyArray<CounterspellChainLink>
): WizardBattleDemoTransition<Extract<BattleRuntimeResolutionResult, { readonly tag: "needsHoles" }>> {
  requireNeedsReaction(result, `Expected ${plan.spell.name} Counterspell window.`)
  let nextBuilder = builder
  let pendingInterrupt = result
  for (const [index, link] of chain.entries()) {
    nextBuilder = pushStep(nextBuilder, {
      title: "Counterspell window",
      detail: link.waitingDetail,
      session: pendingInterrupt.session,
      cue: {
        reactingId: link.reactorId,
        spell: counterspellCue(link)
      }
    })

    const choice = requireCounterspellChoice(pendingInterrupt, {
      reactorId: link.reactorId,
      slotLevel: counterspellSlotLevel
    })
    const nextLink = chain.at(index + 1)
    const counterspellSave = counterspellSavingThrowOutcomeFill(
      requireHole(choice.initialHoles, "savingThrowOutcome"),
      link.interruptedCasterId,
      false
    )
    const reactionResult = resolveBattleRuntimeInterrupt({
      session: pendingInterrupt.session,
      fill: interruptDecisionFill(
        requireResultHole(pendingInterrupt, "interruptDecision"),
        counterspellDecision(
          link.reactorId,
          choice,
          nextLink === undefined
            ? [counterspellSave]
            : [
                counterspellSave,
                spellCastReactionFactsFill([
                  counterspellFactForLink(pendingInterrupt.session.context, nextLink, link.reactorId)
                ])
              ]
        )
      )
    })

    if (nextLink === undefined) {
      requireNeedsHoles(reactionResult, `Expected ${plan.spell.name} to resume after Counterspell chain.`)
      nextBuilder = pushCounterspellCastStep(nextBuilder, link, reactionResult)
      return { builder: nextBuilder, value: reactionResult }
    }
    requireNeedsReaction(
      reactionResult,
      `Expected ${wizardBattleCombatantDisplayName(nextLink.reactorId)} Counterspell window.`
    )
    nextBuilder = pushCounterspellCastStep(nextBuilder, link, reactionResult)
    pendingInterrupt = reactionResult
  }
  /* v8 ignore next -- @preserve -- every finite fixture chain returns from the loop's terminal link */
  throw new Error(`Expected ${plan.spell.name} Counterspell chain to resume.`)
}

function pushCounterspellCastStep(
  builder: WizardBattleDemoBuilder,
  link: CounterspellChainLink,
  result: Extract<BattleRuntimeResolutionResult, { readonly tag: "needsHoles" }>
): WizardBattleDemoBuilder {
  return pushStep(builder, {
    title: "Counterspell",
    detail: link.castDetail,
    session: result.session,
    cue: {
      reactingId: link.reactorId,
      spell: counterspellCue(link),
      labels: [{ combatantId: link.reactorId, text: "Counterspell", tone: "positive" }]
    }
  })
}

function resolveDeclinedCounterspell(
  builder: WizardBattleDemoBuilder,
  plan: AreaSpellPlan,
  result: BattleRuntimeResolutionResult,
  decline: Extract<SpellCastReactionPlan, { readonly kind: "declinedCounterspell" }>
): WizardBattleDemoTransition<Extract<BattleRuntimeResolutionResult, { readonly tag: "needsHoles" }>> {
  requireNeedsReaction(result, `Expected ${wizardBattleCombatantDisplayName(decline.reactorId)} Counterspell window.`)
  requireCounterspellChoice(result, {
    reactorId: decline.reactorId,
    slotLevel: counterspellSlotLevel
  })
  const waitingBuilder = pushStep(builder, {
    title: "Counterspell window",
    detail: decline.detail,
    session: result.session,
    cue: {
      reactingId: decline.reactorId,
      spell: {
        name: "Counterspell",
        casterId: decline.reactorId,
        targetId: plan.casterId,
        color: "#8b5cf6"
      }
    }
  })
  const declined = resolveBattleRuntimeInterrupt({
    session: result.session,
    fill: interruptDecisionFill(
      requireResultHole(result, "interruptDecision"),
      declineInterruptDecision(decline.reactorId)
    )
  })
  requireNeedsHoles(declined, `Expected ${plan.spell.name} to continue after declined Counterspell.`)
  const declinedBuilder = pushStep(waitingBuilder, {
    title: "Counterspell declined",
    detail: `${wizardBattleCombatantDisplayName(decline.reactorId)} declines the reaction.`,
    session: declined.session,
    cue: {
      reactingId: decline.reactorId,
      labels: [{ combatantId: decline.reactorId, text: "Decline", tone: "positive" }]
    }
  })
  return { builder: declinedBuilder, value: declined }
}

type ScriptedDeathSave = { readonly roll: number; readonly targetId: CombatantId }

function passCurrentTurn(
  builder: WizardBattleDemoBuilder,
  actorId: CombatantId,
  detail: string,
  deathSave?: ScriptedDeathSave
): WizardBattleDemoBuilder {
  const actingBuilder = ensureTurnStarted(builder, actorId)
  const nextBuilder = pushStep(actingBuilder, {
    title: "Turn passes",
    detail,
    cue: {}
  })
  const result = endBattleRuntimeTurn({ session: nextBuilder.session, actorId })
  if (result.tag === "resolved") {
    /* v8 ignore next -- @preserve -- a scripted death save is supplied only for turns that expose its hole */
    if (deathSave !== undefined) {
      throw new Error(
        `Did not receive expected Death Saving Throw for ${wizardBattleCombatantDisplayName(deathSave.targetId)}.`
      )
    }
    return {
      ...nextBuilder,
      session: result.session,
      startedTurnActorId: undefined
    }
  }
  return resolveScriptedDeathSave(nextBuilder, result, deathSave)
}

function startCurrentTurnWithDeathSave(
  builder: WizardBattleDemoBuilder,
  deathSave: ScriptedDeathSave
): WizardBattleDemoBuilder {
  const result = resolveBattleRuntimeSubject({
    session: builder.session,
    subject: { tag: "runtimeCommand", actorId: deathSave.targetId, command: "startTurn" },
    fills: []
  })
  return resolveScriptedDeathSave(builder, result, deathSave)
}

function resolveScriptedDeathSave(
  builder: WizardBattleDemoBuilder,
  result: BattleRuntimeResolutionResult,
  deathSave: ScriptedDeathSave | undefined
): WizardBattleDemoBuilder {
  requireNeedsHoles(result, "Expected the turn boundary to ask for a Death Saving Throw.")
  if (result.envelope.frontier.kind !== "holes") {
    throw new Error("Expected a Death Saving Throw Runtime Hole frontier.")
  }
  const deathSavingThrow = requireResultHole(result, "deathSavingThrow")
  /* v8 ignore next -- @preserve -- scripted death-save identity follows the immediately exposed typed hole */
  if (deathSave === undefined || deathSavingThrow.combatantId !== deathSave.targetId) {
    throw new Error("Unexpected Death Saving Throw hole while advancing the wizard battle demo.")
  }
  const resolved = resolveBattleRuntimeSubject({
    session: result.session,
    subject: result.envelope.frontier.replaySubject,
    fills: [deathSavingThrowFill(deathSavingThrow, deathSave.roll)]
  })
  /* v8 ignore next -- @preserve -- the immediately exposed death-save hole is filled above */
  if (resolved.tag !== "resolved") {
    throw new Error(`Expected Death Saving Throw to resolve, got ${resolved.tag}.`)
  }
  const afterSave = {
    ...builder,
    session: resolved.session,
    startedTurnActorId: undefined
  }
  const currentActorId = snapshotBattle(resolved.session.state).currentActorId
  const saveBuilder =
    currentActorId === deathSave.targetId ? ensureTurnStarted(afterSave, deathSave.targetId) : afterSave
  return pushStep(saveBuilder, {
    title: "Death save",
    detail: `${wizardBattleCombatantDisplayName(deathSave.targetId)} rolls ${deathSave.roll}: ${deathSaveText(deathSave.roll)}.`,
    cue: {
      labels: [
        {
          combatantId: deathSave.targetId,
          text: deathSaveText(deathSave.roll),
          tone: deathSave.roll >= deathSaveSuccessThreshold ? "positive" : "negative"
        }
      ]
    }
  })
}

function ensureTurnStarted(builder: WizardBattleDemoBuilder, actorId: CombatantId): WizardBattleDemoBuilder {
  requireCurrentActor(builder.session.state, actorId)
  if (builder.startedTurnActorId === actorId) return builder
  const started = pushStep(builder, {
    title: "Turn starts",
    detail: `${wizardBattleCombatantDisplayName(actorId)} takes the turn.`,
    cue: {}
  })
  return { ...started, startedTurnActorId: actorId }
}

function pushStep(
  builder: WizardBattleDemoBuilder,
  input: Omit<WizardBattleDemoStep, "session"> & { readonly session?: BattleRuntimeSession }
): WizardBattleDemoBuilder {
  return {
    ...builder,
    steps: [...builder.steps, { ...input, session: input.session ?? builder.session }]
  }
}

function requireCurrentActor(state: BattleState, actorId: CombatantId): void {
  const currentActorId = snapshotBattle(state).currentActorId
  /* v8 ignore next -- @preserve -- callers advance the fixture in the battle state's turn order */
  if (currentActorId !== actorId) {
    throw new Error(
      `Expected current actor ${wizardBattleCombatantDisplayName(actorId)}, got ${wizardBattleCombatantDisplayName(currentActorId)}.`
    )
  }
}

function counterspellFactsForPlan(context: BattleRuntimeContext, plan: AreaSpellPlan) {
  if (plan.reaction.kind === "counterspellChain") {
    return [counterspellFactForLink(context, plan.reaction.chain[0], plan.casterId)]
  }
  if (plan.reaction.kind === "declinedCounterspell") {
    return [
      counterspellTriggerFact({
        reactorId: plan.reaction.reactorId,
        casterId: plan.casterId,
        sourceProcedureRef: requireCounterspellProcedureRef(context, plan.reaction.reactorId, counterspellSlotLevel),
        rangeFeet: counterspellRangeFeet
      })
    ]
  }
  const noReaction: Extract<SpellCastReactionPlan, { readonly kind: "none" }> = plan.reaction
  void noReaction
  return []
}

function counterspellFactsDetail(plan: AreaSpellPlan): string {
  if (plan.reaction.kind === "counterspellChain") {
    const firstCounterspell = plan.reaction.chain[0]
    return `${wizardBattleCombatantDisplayName(firstCounterspell.reactorId)} is visible within Counterspell range.`
  }
  if (plan.reaction.kind === "declinedCounterspell") {
    return `${wizardBattleCombatantDisplayName(plan.reaction.reactorId)} is visible within Counterspell range.`
  }
  const noReaction: Extract<SpellCastReactionPlan, { readonly kind: "none" }> = plan.reaction
  void noReaction
  return "The table projection supplies no eligible Counterspell reactor for this casting."
}

function counterspellFactForLink(context: BattleRuntimeContext, link: CounterspellChainLink, casterId: CombatantId) {
  return counterspellTriggerFact({
    reactorId: link.reactorId,
    casterId,
    sourceProcedureRef: requireCounterspellProcedureRef(context, link.reactorId, counterspellSlotLevel),
    rangeFeet: counterspellRangeFeet
  })
}

function savingThrowFillForPlan(
  savingThrow: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  plan: AreaSpellPlan
) {
  const outcomes = plan.outcomes.map(
    (outcome): BattleSavingThrowOutcome => ({
      targetId: outcome.targetId,
      succeeded: outcome.succeeded,
      withoutRoll: true
    })
  )
  if (plan.spell.kind === "fireball") {
    return fireballSavingThrowOutcomeFill(savingThrow, {
      originAnchor: { kind: "tableSelectedPoint" },
      objectId: dryTapestryId,
      outcomes
    })
  }
  const shatterSpell: Extract<AreaSpellDefinition, { readonly kind: "shatter" }> = plan.spell
  void shatterSpell
  return shatterSavingThrowOutcomeFill(savingThrow, {
    originAnchor: { kind: "tableSelectedPoint" },
    nonmagicalUnattendedObjectDamageFacts: [],
    outcomes
  })
}

function spellCue(plan: AreaSpellPlan): NonNullable<WizardBattleDemoCue["spell"]> {
  return {
    name: plan.spell.name,
    casterId: plan.casterId,
    areaCenter: plan.areaCenter,
    areaRadiusFeet: plan.spell.areaRadiusFeet,
    color: plan.spell.color
  }
}

function counterspellCue(link: CounterspellChainLink): NonNullable<WizardBattleDemoCue["spell"]> {
  return {
    name: "Counterspell",
    casterId: link.reactorId,
    targetId: link.interruptedCasterId,
    color: "#8b5cf6"
  }
}

export function wizardBattleDamageSummary(outcomes: WizardBattleDamageSummaryOutcomes): string {
  const failed = outcomes
    .filter((outcome) => !outcome.succeeded)
    .map((outcome) => wizardBattleCombatantDisplayName(outcome.targetId))
  const succeeded = outcomes
    .filter((outcome) => outcome.succeeded)
    .map((outcome) => wizardBattleCombatantDisplayName(outcome.targetId))
  return [
    failed.length === 0 ? "" : `${failed.join(", ")} fail.`,
    succeeded.length === 0 ? "" : `${succeeded.join(", ")} succeed and take half damage.`
  ]
    .filter(Boolean)
    .join(" ")
}

function damageSummary(plan: AreaSpellPlan): string {
  return wizardBattleDamageSummary(plan.outcomes)
}

function deathSaveText(roll: number): string {
  if (roll === 1) return "Nat 1"
  if (roll >= deathSaveSuccessThreshold) return "Success"
  return "Failure"
}

function requireNonEmptySteps(
  steps: ReadonlyArray<WizardBattleDemoStep>
): readonly [WizardBattleDemoStep, ...Array<WizardBattleDemoStep>] {
  /* v8 ignore next -- @preserve -- the fixture builder always authors its initial step before publication */
  if (steps.length < 1) {
    throw new Error("Wizard battle demo did not produce any steps.")
  }
  const first = steps[0]
  return [first, ...steps.slice(1)]
}

function requireInitialSession(spellsById: Readonly<Record<WizardBattleSpellId, SpellRecord>>): BattleRuntimeSession {
  const session = startBattle({
    battleId: battleId("battle:wizard-fireball-counterspell-demo"),
    combatants: WIZARD_BATTLE_DEMO_COMBATANTS.map((combatant) =>
      wizardCreature({
        combatantId: combatant.combatantId,
        displayName: combatant.name,
        initiative: combatant.initiative,
        levelThreeSlots: combatant.levelThreeSlots,
        levelTwoSlots: combatant.levelTwoSlots,
        preparedSpells: combatant.preparedSpellIds.map((spellId) => spellsById[spellId])
      })
    )
  })
  /* v8 ignore next -- @preserve -- battle setup inputs are checked-in typed fixture records */
  if (Result.isFailure(session)) {
    throw new Error(`Wizard battle demo fixture is invalid: ${battleInitializationIssueMessage(session.failure)}`)
  }
  return session.success
}

function wizardCreature(input: {
  readonly combatantId: CombatantId
  readonly displayName: string
  readonly initiative: number
  readonly levelThreeSlots: PositiveInteger
  readonly levelTwoSlots: number
  readonly preparedSpells: ReadonlyArray<SpellRecord>
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [],
      classLevels: [{ className: "wizard", level: 5 }],
      d20Statistics: {
        abilityScores: {
          str: 8,
          dex: 14,
          con: 14,
          int: 18,
          wis: 12,
          cha: 10
        },
        savingThrowProficiencies: ["int", "wis"],
        skillProficiencies: ["arcana", "history"],
        skillExpertise: []
      },
      armorClass: defaultArmorClassState(),
      size: "medium",
      knownLanguages: ["Common"],
      weaponMasteries: [],
      speed: { walkFeet: movementFeet(wizardWalkFeet) },
      currentHp: Hp(wizardHp),
      maxHp: Hp(wizardHp),
      tempHp: Hp(0),
      ammunitionStocks: [],
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 }
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(unarmedStrikeAttackBonus),
        damageAbilityModifier: abilityModifier(0)
      },
      spellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: wizardSpellcastingAbilityModifier
        },
        proficiencyBonus: proficiencyBonus(wizardProficiencyBonus),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: input.preparedSpells,
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [
          ...(input.levelTwoSlots === 0 ? [] : [{ spellLevel: shatterSlotLevel, count: input.levelTwoSlots }]),
          { spellLevel: fireballSlotLevel, count: input.levelThreeSlots }
        ]
      }
    }
  }
}
