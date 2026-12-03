import { Result } from "effect";
import { statBlockId } from "../packages/shared/src/game-facts.ts";
import type { UnitCatalog } from "../packages/surface/src/surface/unit-catalog.ts";
import type { StatBlockRecord } from "../packages/surface/src/surface/stat-block-types.ts";
import { startBattle } from "../packages/battle-runtime/src/battle-start.ts";
import { statBlockProjectionIssuesForActor } from "../packages/battle-runtime/src/stat-block-presentation.ts";
import { statBlockArmorClassInitializationEvidence } from "../packages/battle-runtime/src/stat-block-combatant-admission.ts";
import {
  battleId,
  combatantId,
  initiativeScore,
} from "../packages/battle-runtime/src/identity.ts";
import type { StatBlockSpellcastingPressureAdmissionEvidence } from "../packages/battle-runtime/src/stat-block-procedure-pressure.ts";

/** Verification-only composition isolates one procedure; it makes no whole-parent support claim. */
export function spellcastingPressureAdmissionEvidence(input: {
  readonly isolationBase: StatBlockRecord;
  readonly unitCatalog: UnitCatalog;
}): Extract<
  StatBlockSpellcastingPressureAdmissionEvidence,
  { kind: "available" }
> {
  return {
    kind: "available",
    admit: ({ record, section, entry }) => {
      if (input.isolationBase.provenance.kind !== "synthetic-test")
        return Result.fail("nonSyntheticIsolationBase");
      if (
        entry.kind !== "executable" ||
        entry.procedure.kind !== "spellcasting"
      )
        return Result.fail("notSpellcasting");
      const {
        actions: _actions,
        bonusActions: _bonusActions,
        resources: _resources,
        ...baseFacts
      } = input.isolationBase.statBlock;
      const isolated: StatBlockRecord = {
        ...input.isolationBase,
        id: statBlockId("synthetic_pressure_spellcasting"),
        statBlock: {
          ...baseFacts,
          ac: record.statBlock.ac,
          abilityScores: record.statBlock.abilityScores,
          ...(record.statBlock.resources === undefined
            ? {}
            : { resources: record.statBlock.resources }),
          ...(section === "actions"
            ? { actions: [entry] }
            : { bonusActions: [entry] }),
        },
      };
      const actorId = combatantId("pressure-spellcasting-caster");
      const pressureBattleId = battleId("pressure-spellcasting-admission");
      const started = startBattle({
        battleId: pressureBattleId,
        combatants: [
          {
            combatantId: actorId,
            statBlock: isolated,
            unitCatalog: input.unitCatalog,
            initiative: initiativeScore(20),
            ammunitionStocks: [],
            conditions: [],
          },
        ],
      });
      if (Result.isFailure(started))
        return Result.fail("initializationRejected");
      const actor = started.success.state.combatants.get(actorId);
      if (actor?.origin.kind !== "statBlock")
        return Result.fail("missingStatBlockActor");
      const binding = actor.origin.execution.procedureBindings.find(
        (candidate) =>
          candidate.procedure.kind === "spellcasting" &&
          candidate.procedure.section === section &&
          candidate.procedure.procedureOrdinal === entry.procedureOrdinal,
      );
      if (binding?.procedure.kind !== "spellcasting")
        return Result.fail("missingSpellcastingBinding");
      if (actor.armorClass.base.kind !== "stat_block")
        return Result.fail("missingStatBlockArmorClass");
      const evidence = statBlockArmorClassInitializationEvidence({
        armorClass: actor.armorClass.base.ac,
        execution: actor.origin.execution,
      });
      const armorClassIncludedEffects = evidence.includedEffects.flatMap(
        ({ invocationRef }) =>
          invocationRef.procedureRef === binding.procedureRef
            ? [
                {
                  groupOrdinal: invocationRef.groupOrdinal,
                  invocationOrdinal: invocationRef.invocationOrdinal,
                },
              ]
            : [],
      );
      const spellInvocationWorldEvidence = (
        statBlockProjectionIssuesForActor(
          started.success.state,
          started.success.context,
          actorId,
        ) ?? []
      ).flatMap(({ source }) =>
        source.kind === "spellInvocation" &&
        source.invocationRef.procedureRef === binding.procedureRef
          ? [source]
          : [],
      );
      return Result.succeed({
        procedure: binding.procedure,
        spellInvocationWorldEvidence,
        armorClassIncludedEffects,
      });
    },
  };
}
