import type { ProgressionCreationFill, ProgressionCreationHole } from "@dnd/character-creation-runtime"
import { useState } from "react"

const SELECT_STYLES = "w-full rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-gray-100"

export function ProgressionStep({
  hole,
  onFill
}: {
  hole: ProgressionCreationHole
  onFill: (fill: ProgressionCreationFill) => void
}) {
  const [startingClass, setStartingClass] = useState("")
  const [targetId, setTargetId] = useState("")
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
  const targets = selectedClass
    ? [
        ...Array.from({ length: frontier?.throughClassLevel ?? 0 }, (_, index) => ({
          id: `level:${index + 1}`,
          label: `${selectedClass.label} level ${index + 1}`,
          classPath: [
            selectedClass.classUnitId,
            ...Array.from({ length: index }, () => selectedClass.classUnitId)
          ] satisfies ProgressionCreationFill["classPath"]
        })),
        ...hole.classes
          .filter(({ classUnitId }) =>
            multiclassTargets.some(({ gainedClassUnitId }) => gainedClassUnitId === classUnitId)
          )
          .map(({ classUnitId, label }) => ({
            id: `multiclass:${classUnitId}`,
            label: `Add 1 level of ${label}`,
            classPath: [selectedClass.classUnitId, classUnitId] satisfies ProgressionCreationFill["classPath"]
          }))
      ]
    : []
  const target = targets.find(({ id }) => id === targetId) ?? targets.at(0)

  return (
    <fieldset className="space-y-3 rounded-lg border border-gray-800 bg-gray-950/40 p-3">
      <label className="block space-y-2">
        <span className="text-xs font-medium uppercase tracking-wide text-gray-400">Starting class</span>
        <select
          className={SELECT_STYLES}
          onChange={(event) => {
            setStartingClass(event.target.value)
            setTargetId("")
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
          <select className={SELECT_STYLES} onChange={(event) => setTargetId(event.target.value)} value={target.id}>
            {targets.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        className="rounded-md border border-amber-500 px-4 py-2 text-sm text-amber-200 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        disabled={target === undefined}
        onClick={() => {
          if (target) onFill({ kind: "progression", holeId: hole.holeId, classPath: target.classPath })
        }}
        type="button"
      >
        Submit Class Progression
      </button>
    </fieldset>
  )
}
