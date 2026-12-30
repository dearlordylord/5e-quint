// @vitest-environment jsdom
import {
  BACKGROUND_EQUIPMENT_CHOICE_KEY,
  boundedChoiceCardinality,
  CLASS_EQUIPMENT_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  createCharacterDraft,
  creationChoiceOptionId,
  type CreationFill,
  type CreationFinalizationResult,
  type CreationHole,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  LOADOUT_WEAPON_SLOT,
  unitChoiceKey,
  unitChoiceSourceUnitId
} from "@dnd/character-creation-runtime"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { Result } from "effect"
import { describe, expect, it, vi } from "vitest"

import { FIGHTER_EXAMPLE_DRAFT } from "./characterCreationPresets.ts"
import { applyCharacterCreationFill, assessCharacterDraft } from "./characterCreationRuntime.ts"
import { CharacterCreationStepContent } from "./CharacterCreationStepContent.tsx"

function acceptFill(draft: ReturnType<typeof createCharacterDraft>, fill: CreationFill) {
  const result = applyCharacterCreationFill(draft, fill)
  if (result.tag !== "accepted") {
    throw new Error(`Expected accepted test fill: ${JSON.stringify(result.issues)}`)
  }
  return result.draft
}

function renderProgressionStep() {
  const onFill = vi.fn()
  // The page assesses the draft again on every render.
  const step = () => {
    const draft = createCharacterDraft({})
    const assessment = assessCharacterDraft(draft)
    return (
      <CharacterCreationStepContent
        currentStep="class"
        draft={draft}
        finalization={assessment.finalization}
        holes={assessment.holes}
        onFill={onFill}
      />
    )
  }
  const { rerender } = render(step())
  return {
    onFill,
    rerenderPage: () => rerender(step()),
    picker: screen.getByRole("combobox", { name: "Starting class" }),
    submit: screen.getByRole("button", { name: "Submit Class Progression" })
  }
}

function addLevels(count: number) {
  const addLevel = screen.getByRole("button", { name: "Add a level" })
  for (let added = 0; added < count; added += 1) fireEvent.click(addLevel)
}

describe("CharacterCreationStepContent", () => {
  it("asks one question per slot that names each owned item, and fills the picked weapon", () => {
    let draft = createCharacterDraft({})
    const progression = assessCharacterDraft(draft).holes.find((hole) => hole.kind === "progression")
    if (!progression) throw new Error("Expected progression")
    const fighter = progression.classes.find((candidate) => candidate.classUnitId === "class_fighter")
    if (!fighter) throw new Error("Expected Fighter")
    draft = acceptFill(draft, {
      kind: "progression",
      holeId: progression.holeId,
      classPath: [fighter.classUnitId]
    })
    const fillChoice = (predicate: (hole: Extract<CreationHole, { kind: "choice" }>) => boolean, optionId: string) => {
      const hole = assessCharacterDraft(draft).holes.find(
        (candidate) => candidate.kind === "choice" && predicate(candidate)
      )
      if (!hole || hole.kind !== "choice") throw new Error(`Expected choice for ${optionId}`)
      draft = acceptFill(draft, { kind: "choice", holeId: hole.holeId, optionIds: [creationChoiceOptionId(optionId)] })
    }
    fillChoice((hole) => hole.source.tag === "draft" && hole.source.path === "draft.background", "background_soldier")
    fillChoice(
      (hole) => hole.source.tag === "unitChoice" && hole.source.choiceKey === CLASS_EQUIPMENT_CHOICE_KEY,
      "option_a"
    )
    fillChoice(
      (hole) => hole.source.tag === "unitChoice" && hole.source.choiceKey === BACKGROUND_EQUIPMENT_CHOICE_KEY,
      "option_b"
    )
    fillChoice(
      (hole) => hole.source.tag === "unitChoice" && hole.source.choiceKey === EQUIPMENT_PURCHASE_CHOICE_KEY,
      "weapon_quarterstaff"
    )
    const assessment = assessCharacterDraft(draft)
    const weapon = assessment.holes.find((hole) => hole.source.tag === "loadout" && hole.source.slot === "weapon")
    if (!weapon) throw new Error("Expected the weapon question")
    const onFill = vi.fn()
    render(
      <CharacterCreationStepContent
        currentStep="details"
        draft={draft}
        finalization={assessment.finalization}
        holes={assessment.holes}
        onFill={onFill}
      />
    )
    const weaponQuestion = screen.getByRole("combobox", { name: "Weapon" })
    expect(
      within(weaponQuestion)
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toEqual([
      "Select an option",
      "Quarterstaff, one-handed",
      "Quarterstaff, two-handed",
      "Greatsword",
      "Flail",
      "Javelin",
      "Empty hands"
    ])
    expect(
      within(screen.getByRole("combobox", { name: "Armor" }))
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toEqual(["Select an option", "Chain Mail", "No armor"])
    fireEvent.change(weaponQuestion, { target: { value: "weapon_quarterstaff:two_handed" } })
    expect(onFill).toHaveBeenCalledWith({
      kind: "choice",
      holeId: weapon.holeId,
      optionIds: ["weapon_quarterstaff:two_handed"]
    })
    expect(
      assessCharacterDraft(acceptFill(draft, onFill.mock.calls[0][0])).holes.some(
        (hole) => hole.source.tag === "loadout" && hole.source.slot === "weapon"
      )
    ).toBe(false)
  })
  it("builds a class path level by level", () => {
    const { onFill, picker, submit } = renderProgressionStep()
    expect(submit).toHaveProperty("disabled", true)
    fireEvent.click(submit)
    expect(onFill).not.toHaveBeenCalled()

    fireEvent.change(picker, { target: { value: "class_fighter" } })
    addLevels(1)
    // A new level repeats the class before it.
    expect(screen.getByRole("combobox", { name: "Level 2 class" })).toHaveProperty("value", "class_fighter")
    fireEvent.change(screen.getByRole("spinbutton", { name: "Level 2 Fighter Hit Die result (d10)" }), {
      target: { value: "9" }
    })
    fireEvent.change(screen.getByRole("combobox", { name: "Level 2 class" }), { target: { value: "class_wizard" } })
    const roll = screen.getByRole("spinbutton", { name: "Level 2 Wizard Hit Die result (d6)" })
    expect(roll).toHaveProperty("value", "")
    fireEvent.change(roll, { target: { value: "7" } })
    expect(submit).toHaveProperty("disabled", true)
    expect(screen.getByRole("alert").textContent).toContain("size of the Hit Die")
    fireEvent.change(roll, { target: { value: "6" } })
    addLevels(1)
    fireEvent.change(screen.getByRole("combobox", { name: "Level 3 class" }), { target: { value: "class_fighter" } })
    fireEvent.click(submit)
    expect(onFill).toHaveBeenLastCalledWith({
      kind: "progression",
      holeId: "cc:draft:draft.progression.initial",
      classPath: [
        "class_fighter",
        {
          classUnitId: "class_wizard",
          hitPointRule: { tag: "rolledHigherLevelGain", hitDieResult: 6 }
        },
        "class_fighter"
      ]
    })

    const removeLevel = screen.getByRole("button", { name: "Remove the last level" })
    fireEvent.click(removeLevel)
    fireEvent.click(removeLevel)
    expect(removeLevel).toHaveProperty("disabled", true)
    fireEvent.click(submit)
    expect(onFill).toHaveBeenLastCalledWith({
      kind: "progression",
      holeId: "cc:draft:draft.progression.initial",
      classPath: ["class_fighter"]
    })
  })

  it("offers each class up to its supported level and stops at level 20", () => {
    const { picker } = renderProgressionStep()
    const classOptions = (level: number) =>
      within(screen.getByRole("combobox", { name: `Level ${level} class` }))
        .getAllByRole("option")
        .map((option) => option.getAttribute("value"))

    fireEvent.change(picker, { target: { value: "class_rogue" } })
    addLevels(10)
    // Rogue stops at level 10, so level 11 starts another class.
    expect(classOptions(10)).toContain("class_rogue")
    expect(classOptions(11)).not.toContain("class_rogue")
    fireEvent.change(screen.getByRole("combobox", { name: "Level 11 class" }), { target: { value: "class_ranger" } })
    addLevels(9)
    expect(screen.getByRole("combobox", { name: "Level 20 class" })).toHaveProperty("value", "class_ranger")
    expect(screen.getByRole("button", { name: "Add a level" })).toHaveProperty("disabled", true)
    // Changing the starting class starts the path again.
    fireEvent.change(picker, { target: { value: "class_wizard" } })
    expect(screen.queryByRole("combobox", { name: "Level 2 class" })).toBeNull()
  })

  it("still repeats the class before a new level after the page renders again", () => {
    const { picker, rerenderPage } = renderProgressionStep()
    fireEvent.change(picker, { target: { value: "class_fighter" } })
    rerenderPage()
    addLevels(1)
    expect(screen.getByRole("combobox", { name: "Level 2 class" })).toHaveProperty("value", "class_fighter")
  })

  it("submits the selected background from the single-choice picker", () => {
    const draft = createCharacterDraft({})
    const assessment = assessCharacterDraft(draft)
    const progressionHole = assessment.holes.find((hole) => hole.kind === "progression")
    if (progressionHole === undefined) throw new Error("Expected progression hole.")
    const [startingClass] = progressionHole.classes
    const progressed = acceptFill(draft, {
      kind: "progression",
      holeId: progressionHole.holeId,
      classPath: [startingClass.classUnitId]
    })
    const progressedAssessment = assessCharacterDraft(progressed)
    const backgroundHole = progressedAssessment.holes.find(
      (hole) => hole.kind === "choice" && hole.source.tag === "draft" && hole.source.path === "draft.background"
    )
    if (backgroundHole?.kind !== "choice") throw new Error("Expected background choice.")
    const [option] = backgroundHole.options
    const onFill = vi.fn()

    render(
      <CharacterCreationStepContent
        currentStep="origin"
        draft={progressed}
        finalization={progressedAssessment.finalization}
        holes={progressedAssessment.holes}
        onFill={onFill}
      />
    )

    fireEvent.change(screen.getByRole("combobox", { name: "Background" }), {
      target: { value: option.optionId }
    })
    expect(onFill).toHaveBeenCalledWith({
      kind: "choice",
      holeId: backgroundHole.holeId,
      optionIds: [option.optionId]
    })
  })

  it("supports bounded multi-choice holes, including deselection and the maximum gate", () => {
    const draft = createCharacterDraft({})
    const progressionHole = assessCharacterDraft(draft).holes.find((hole) => hole.kind === "progression")
    if (progressionHole === undefined) throw new Error("Expected progression hole.")
    const [startingClass] = progressionHole.classes
    const progressed = acceptFill(draft, {
      kind: "progression",
      holeId: progressionHole.holeId,
      classPath: [startingClass.classUnitId]
    })
    const assessment = assessCharacterDraft(progressed)
    const onFill = vi.fn()
    render(
      <CharacterCreationStepContent
        currentStep="origin"
        draft={progressed}
        finalization={assessment.finalization}
        holes={assessment.holes}
        onFill={onFill}
      />
    )

    const languageSubmit = screen.getByRole("button", { name: /Submit Languages/i })
    const languageGroup = languageSubmit.parentElement
    if (languageGroup === null) throw new Error("Expected language choice group.")
    const choices = Array.from(languageGroup.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
    expect(choices.length).toBeGreaterThan(1)
    const [firstChoice] = choices

    fireEvent.click(firstChoice)
    fireEvent.click(firstChoice)
    expect(languageSubmit).toHaveProperty("disabled", true)
    for (const choice of choices) {
      if (!choice.disabled) fireEvent.click(choice)
    }
    expect(choices.some((choice) => choice.disabled)).toBe(true)
    expect(languageSubmit).toHaveProperty("disabled", false)
    fireEvent.click(languageSubmit)
    expect(onFill).toHaveBeenCalledWith(expect.objectContaining({ kind: "choice" }))
  })

  it("renders ability, empty details, incomplete review, and ready review states", () => {
    const draft = createCharacterDraft({})
    const assessment = assessCharacterDraft(draft)
    const onFill = vi.fn()
    const { rerender } = render(
      <CharacterCreationStepContent
        currentStep="abilityScores"
        draft={draft}
        finalization={assessment.finalization}
        holes={assessment.holes}
        onFill={onFill}
      />
    )
    expect(screen.getByRole("button", { name: "Submit Ability Scores" })).toBeTruthy()

    rerender(
      <CharacterCreationStepContent
        currentStep="details"
        draft={draft}
        finalization={assessment.finalization}
        holes={assessment.holes}
        onFill={onFill}
      />
    )
    expect(screen.getByText("This step is complete.")).toBeTruthy()

    rerender(
      <CharacterCreationStepContent
        currentStep="review"
        draft={draft}
        finalization={assessment.finalization}
        holes={assessment.holes}
        onFill={onFill}
      />
    )
    expect(screen.getByText(/Fill Ability Score Generation/)).toBeTruthy()

    const ready = assessCharacterDraft(FIGHTER_EXAMPLE_DRAFT)
    expect(ready.finalization.tag).toBe("ready")
    if (ready.finalization.tag !== "ready") return
    rerender(
      <CharacterCreationStepContent
        currentStep="review"
        draft={FIGHTER_EXAMPLE_DRAFT}
        finalization={ready.finalization}
        holes={ready.holes}
        onFill={onFill}
      />
    )
    expect(screen.getByText("Character Build")).toBeTruthy()
  })

  it("renders typed finalization issues in review", () => {
    const draft = createCharacterDraft({})
    const finalization = {
      tag: "invalid",
      issues: [
        {
          tag: "unsupportedFinalization",
          cause: { tag: "speciesSizeMismatch" }
        }
      ]
    } as const satisfies CreationFinalizationResult

    render(
      <CharacterCreationStepContent
        currentStep="review"
        draft={draft}
        finalization={finalization}
        holes={[]}
        onFill={vi.fn()}
      />
    )

    expect(screen.getByText("Finalization Issues")).toBeTruthy()
    expect(screen.getByText(/speciesSizeMismatch/)).toBeTruthy()
  })

  it("renders a bounded loadout choice using its domain source label", () => {
    const draft = createCharacterDraft({})
    const assessment = assessCharacterDraft(draft)
    const existingHole = assessment.holes[0]
    const secondExistingHole = assessment.holes[1]
    const cardinality = boundedChoiceCardinality({ min: 1, max: 2 })
    const sourceUnitId = unitChoiceSourceUnitId("synthetic_class_feature")
    const choiceKey = unitChoiceKey(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)
    if (cardinality === undefined || Result.isFailure(sourceUnitId) || Result.isFailure(choiceKey)) {
      throw new Error("Expected synthetic loadout test facts.")
    }
    const loadoutHole = {
      kind: "choice",
      holeId: existingHole.holeId,
      source: {
        tag: "loadout",
        slot: LOADOUT_WEAPON_SLOT
      },
      cardinality,
      options: [
        { optionId: creationChoiceOptionId("one-handed"), label: "One handed" },
        { optionId: creationChoiceOptionId("two-handed"), label: "Two handed" }
      ]
    } as const satisfies CreationHole
    const unitChoiceHole = {
      ...loadoutHole,
      holeId: secondExistingHole.holeId,
      source: {
        tag: "unitChoice",
        unitId: sourceUnitId.success,
        choiceKey: choiceKey.success
      },
      options: [
        { optionId: creationChoiceOptionId("athletics"), label: "Athletics" },
        { optionId: creationChoiceOptionId("history"), label: "History" }
      ]
    } as const satisfies CreationHole
    const onFill = vi.fn()

    render(
      <CharacterCreationStepContent
        currentStep="details"
        draft={draft}
        finalization={assessment.finalization}
        holes={[loadoutHole, unitChoiceHole]}
        onFill={onFill}
      />
    )

    expect(screen.getByText("Weapon (1-2 choices)")).toBeTruthy()
    expect(screen.getByText("Class Skill Proficiency Choice (1-2 choices)")).toBeTruthy()
    fireEvent.click(screen.getByRole("checkbox", { name: "One handed" }))
    fireEvent.click(screen.getByRole("button", { name: "Submit Weapon" }))
    expect(onFill).toHaveBeenCalledWith(expect.objectContaining({ kind: "choice" }))
  })
})
