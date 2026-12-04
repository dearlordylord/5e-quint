import type { ProgressionCreationFill, ProgressionCreationHole } from "@dnd/character-creation-runtime"
import { DieRollResult } from "@dnd/shared/types"
import { useState } from "react"

const SELECT_STYLES = "w-full rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-gray-100"
const FIRST_ADVANCEMENT_LEVEL = 2

function progressionTargets(
  classes: ProgressionCreationHole["classes"],
  selectedClass: ProgressionCreationHole["classes"][number] | undefined,
  throughClassLevel: number,
  multiclassTargets: ProgressionCreationHole["capabilities"]["firstMulticlassLevelGains"]
) {
  return selectedClass
    ? [
        ...Array.from({ length: throughClassLevel }, (_, index) => ({
          id: `level:${index + 1}`,
          label: `${selectedClass.label} level ${index + 1}`,
          gainedClasses: Array.from({ length: index }, () => selectedClass)
        })),
        ...classes
          .filter(({ classUnitId }) =>
            multiclassTargets.some(({ gainedClassUnitId }) => gainedClassUnitId === classUnitId)
          )
          .map((gainedClass) => ({
            id: `multiclass:${gainedClass.classUnitId}`,
            label: `Add 1 level of ${gainedClass.label}`,
            gainedClasses: [gainedClass]
          }))
      ]
    : []
}

export function ProgressionStep({
  hole,
  onFill
}: {
  hole: ProgressionCreationHole
  onFill: (fill: ProgressionCreationFill) => void
}) {
  const [startingClass, setStartingClass] = useState("")
  const [targetId, setTargetId] = useState("")
  const [hitDieResults, setHitDieResults] = useState<Record<number, string>>({})
  const { firstMulticlassLevelGains, singleClassLevelFrontiers } = hole.capabilities
  const startingClasses = hole.classes.filter(
    ({ classUnitId }) =>
      singleClassLevelFrontiers.some((frontier) => frontier.classUnitId === classUnitId) ||
      firstMulticlassLevelGains.some((gain) => gain.startingClassUnitId === classUnitId)
  )
  const selectedClass = startingClasses.find(({ classUnitId }) => classUnitId === startingClass)
  const frontier = singleClassLevelFrontiers.find(({ classUnitId }) => classUnitId === startingClass)
  const multiclassTargets = firstMulticlassLevelGains.filter(
    ({ startingClassUnitId }) => startingClassUnitId === startingClass
  )
  const targets = progressionTargets(hole.classes, selectedClass, frontier?.throughClassLevel ?? 0, multiclassTargets)
  const target = targets.find(({ id }) => id === targetId) ?? targets.at(0)
  const gainedClasses = target === undefined ? [] : target.gainedClasses
  const hasInvalidRoll = gainedClasses.some(({ hitPointDie }, index) => {
    const rawRoll = hitDieResults[index]
    if (!rawRoll) return false
    const roll = Number(rawRoll)
    return !Number.isInteger(roll) || roll < 1 || roll > hitPointDie
  })

  return (
    <fieldset className="space-y-3 rounded-lg border border-gray-800 bg-gray-950/40 p-3">
      <label className="block space-y-2">
        <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Starting class</span>
        <select
          className={SELECT_STYLES}
          onChange={(event) => {
            setStartingClass(event.target.value)
            setTargetId("")
            setHitDieResults({})
          }}
          value={startingClass}
        >
          <option value="">Select a starting class</option>
          {startingClasses.map(({ classUnitId, label }) => (
            <option key={classUnitId} value={classUnitId}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <label className="block space-y-2">
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Class progression</span>
          <select
            className={SELECT_STYLES}
            onChange={(event) => {
              setTargetId(event.target.value)
              setHitDieResults({})
            }}
            value={target.id}
          >
            {targets.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <ProgressionHitDieInputs
        gainedClasses={gainedClasses}
        hitDieResults={hitDieResults}
        onChange={(index, value) => setHitDieResults((results) => ({ ...results, [index]: value }))}
      />
      {hasInvalidRoll && (
        <p role="alert" className="text-sm text-amber-200">
          Enter a whole number between 1 and the size of the Hit Die.
        </p>
      )}
      <button
        className="rounded-md border border-amber-500 px-4 py-2 text-sm text-amber-200 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        disabled={target === undefined || hasInvalidRoll}
        onClick={() => {
          if (selectedClass === undefined || target === undefined || hasInvalidRoll) return
          onFill({
            kind: "progression",
            holeId: hole.holeId,
            classPath: [
              selectedClass.classUnitId,
              ...target.gainedClasses.map<ProgressionCreationFill["classPath"][number]>(({ classUnitId }, index) => {
                const rawRoll = hitDieResults[index]
                return rawRoll
                  ? {
                      classUnitId,
                      hitPointRule: {
                        tag: "rolledHigherLevelGain",
                        hitDieResult: DieRollResult(Number(rawRoll))
                      }
                    }
                  : classUnitId
              })
            ]
          })
        }}
        type="button"
      >
        Submit Class Progression
      </button>
    </fieldset>
  )
}

function ProgressionHitDieInputs({
  gainedClasses,
  hitDieResults,
  onChange
}: {
  gainedClasses: ProgressionCreationHole["classes"]
  hitDieResults: Readonly<Record<number, string>>
  onChange: (index: number, value: string) => void
}) {
  return (
    <>
      {gainedClasses.length > 0 && (
        <p className="text-sm text-gray-300">
          Enter a Hit Die result for rolled HP, or leave the field blank for fixed HP.
        </p>
      )}
      {gainedClasses.map(({ hitPointDie, label }, index) => (
        <label className="block space-y-2" key={index}>
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Level {index + FIRST_ADVANCEMENT_LEVEL} {label} Hit Die result (d{hitPointDie})
          </span>
          <input
            className={SELECT_STYLES}
            type="number"
            min={1}
            max={hitPointDie}
            step={1}
            value={hitDieResults[index] ?? ""}
            onChange={(event) => onChange(index, event.target.value)}
          />
        </label>
      ))}
    </>
  )
}
