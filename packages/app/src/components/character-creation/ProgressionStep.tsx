import {
  isSupportedClassPath,
  type ProgressionCreationFill,
  type ProgressionCreationHole
} from "@dnd/character-creation-runtime"
import { DieRollResult } from "@dnd/shared/types"
import { useState } from "react"

const SELECT_STYLES = "w-full rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-gray-100"
const LABEL_STYLES = "text-xs font-medium uppercase tracking-wide text-gray-400"
const SECONDARY_BUTTON_STYLES =
  "rounded-md border border-gray-700 px-3 py-1 text-sm text-gray-200 transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
const FIRST_ADVANCEMENT_LEVEL = 2

type ProgressionClass = ProgressionCreationHole["classes"][number]
type ClassLevel = {
  readonly gainedClass: ProgressionClass
  /** As typed. Blank takes the fixed Hit Points. */
  readonly hitDieResult: string
}

function isInvalidRoll({ gainedClass, hitDieResult }: ClassLevel) {
  if (!hitDieResult) return false
  const roll = Number(hitDieResult)
  return !Number.isInteger(roll) || roll < 1 || roll > gainedClass.hitPointDie
}

function classPathEntry({ gainedClass, hitDieResult }: ClassLevel): ProgressionCreationFill["classPath"][number] {
  return hitDieResult
    ? {
        classUnitId: gainedClass.classUnitId,
        hitPointRule: { tag: "rolledHigherLevelGain", hitDieResult: DieRollResult(Number(hitDieResult)) }
      }
    : gainedClass.classUnitId
}

/** The path to submit, once it has a starting class and every roll fits its Hit Die. */
function completeClassPath(
  startingClass: ProgressionClass | undefined,
  higherLevels: ReadonlyArray<ClassLevel>
): ProgressionCreationFill["classPath"] | undefined {
  return startingClass === undefined || higherLevels.some(isInvalidRoll)
    ? undefined
    : [startingClass.classUnitId, ...higherLevels.map(classPathEntry)]
}

/** A new level repeats the class before it while that class has levels left. */
function nextLevelClass(
  classes: ReadonlyArray<ProgressionClass>,
  startingClass: ProgressionClass | undefined,
  higherLevels: ReadonlyArray<ClassLevel>
) {
  const lastClass = higherLevels.length === 0 ? startingClass : higherLevels[higherLevels.length - 1].gainedClass
  return classes.find(({ classUnitId }) => classUnitId === lastClass?.classUnitId) ?? classes.at(0)
}

export function ProgressionStep({
  hole,
  onFill
}: {
  hole: ProgressionCreationHole
  onFill: (fill: ProgressionCreationFill) => void
}) {
  const [startingClass, setStartingClass] = useState<ProgressionClass>()
  const [higherLevels, setHigherLevels] = useState<ReadonlyArray<ClassLevel>>([])
  /** The classes a level can be in, beside the character's other levels. */
  const classesBeside = (otherLevels: ReadonlyArray<ClassLevel>) =>
    startingClass === undefined
      ? []
      : hole.classes.filter(({ classUnitId }) =>
          isSupportedClassPath(
            [startingClass.classUnitId, ...otherLevels.map(({ gainedClass }) => gainedClass.classUnitId), classUnitId],
            hole.capabilities
          )
        )
  const nextClass = nextLevelClass(classesBeside(higherLevels), startingClass, higherLevels)
  const hasInvalidRoll = higherLevels.some(isInvalidRoll)
  const classPath = completeClassPath(startingClass, higherLevels)
  const replaceLevel = (index: number, level: ClassLevel) =>
    setHigherLevels((levels) => levels.map((current, levelIndex) => (levelIndex === index ? level : current)))

  return (
    <fieldset className="space-y-3 rounded-lg border border-gray-800 bg-gray-950/40 p-3">
      <label className="block space-y-2">
        <span className={LABEL_STYLES}>Starting class</span>
        <select
          className={SELECT_STYLES}
          onChange={(event) => {
            setStartingClass(hole.classes.find(({ classUnitId }) => classUnitId === event.target.value))
            setHigherLevels([])
          }}
          value={startingClass?.classUnitId ?? ""}
        >
          <option value="">Select a starting class</option>
          {hole.classes.map(({ classUnitId, label }) => (
            <option key={classUnitId} value={classUnitId}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {higherLevels.length > 0 && (
        <p className="text-sm text-gray-300">
          Enter a Hit Die result for rolled HP, or leave the field blank for fixed HP.
        </p>
      )}
      {higherLevels.map((level, index) => (
        <ClassLevelInputs
          characterLevel={index + FIRST_ADVANCEMENT_LEVEL}
          classes={classesBeside(higherLevels.filter((_, levelIndex) => levelIndex !== index))}
          key={index}
          level={level}
          onChange={(changed) => replaceLevel(index, changed)}
        />
      ))}
      <div className="flex gap-2">
        <button
          className={SECONDARY_BUTTON_STYLES}
          disabled={nextClass === undefined}
          onClick={
            nextClass === undefined
              ? undefined
              : () => setHigherLevels((levels) => [...levels, { gainedClass: nextClass, hitDieResult: "" }])
          }
          type="button"
        >
          Add a level
        </button>
        <button
          className={SECONDARY_BUTTON_STYLES}
          disabled={higherLevels.length === 0}
          onClick={() => setHigherLevels((levels) => levels.slice(0, levels.length - 1))}
          type="button"
        >
          Remove the last level
        </button>
      </div>
      {hasInvalidRoll && (
        <p role="alert" className="text-sm text-amber-200">
          Enter a whole number between 1 and the size of the Hit Die.
        </p>
      )}
      <button
        className="rounded-md border border-amber-500 px-4 py-2 text-sm text-amber-200 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        disabled={classPath === undefined}
        onClick={
          classPath === undefined ? undefined : () => onFill({ kind: "progression", holeId: hole.holeId, classPath })
        }
        type="button"
      >
        Submit Class Progression
      </button>
    </fieldset>
  )
}

function ClassLevelInputs({
  characterLevel,
  classes,
  level,
  onChange
}: {
  characterLevel: number
  classes: ReadonlyArray<ProgressionClass>
  level: ClassLevel
  onChange: (level: ClassLevel) => void
}) {
  const { gainedClass, hitDieResult } = level
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="block space-y-2">
        <span className={LABEL_STYLES}>Level {characterLevel} class</span>
        <select
          className={SELECT_STYLES}
          onChange={(event) => {
            const changedClass = classes.find(({ classUnitId }) => classUnitId === event.target.value)
            if (changedClass !== undefined) onChange({ gainedClass: changedClass, hitDieResult: "" })
          }}
          value={gainedClass.classUnitId}
        >
          {classes.map(({ classUnitId, label }) => (
            <option key={classUnitId} value={classUnitId}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-2">
        <span className={LABEL_STYLES}>
          Level {characterLevel} {gainedClass.label} Hit Die result (d{gainedClass.hitPointDie})
        </span>
        <input
          className={SELECT_STYLES}
          type="number"
          min={1}
          max={gainedClass.hitPointDie}
          step={1}
          value={hitDieResult}
          onChange={(event) => onChange({ gainedClass, hitDieResult: event.target.value })}
        />
      </label>
    </div>
  )
}
