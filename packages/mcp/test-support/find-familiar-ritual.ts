export function wizardFamiliarStart(
  expectedGeneration: unknown,
  companionId: string,
  formId = "cat",
) {
  return {
    kind: "findFamiliarRitual",
    step: {
      kind: "start",
      expectedGeneration,
      effect: {
        companionId,
        selectedForm: { tag: "normalNamedForm", formId },
        creatureTypeOverrideChoiceId: "fey",
      },
      table: {
        readingSpellbookForSource: "class_wizard",
        concentrationEstablished: true,
        verbalAndSomaticComponentsAvailable: true,
        burningIncenseValueGp: 10,
      },
    },
  };
}

export function wizardFamiliarInterval(
  expected: unknown,
  ticks: number,
  kind: "continuousCasting" | "completion",
) {
  return {
    kind: "findFamiliarRitual",
    step: {
      kind,
      expected,
      ticks,
      readingSpellbookForSource: "class_wizard",
      keptConcentration: true,
      tookRequiredMagicActions: true,
      suppliedVerbalAndSomaticComponents: true,
      burningIncenseValueGp: 10,
      ...(kind === "completion"
        ? {
            tableConsumedBurningIncense: true,
            placement: { unoccupied: true, feetFromCaster: 10 },
          }
        : {}),
    },
  };
}
