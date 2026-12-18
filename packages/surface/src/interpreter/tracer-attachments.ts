import type { Attachment, Range } from "../surface/types.ts";
import type { TraceNode, TraceNodeId } from "./tracer-model.ts";
import {
  describeAreaOccupantDispositionFilter,
  describeAreaOccupantPerceptionFilter,
  describeAreaExclusions,
  describeAreaUnaffectedCreatures,
  describeAreaOrigin,
  describeAreaShape,
  describeAttachmentHole,
  describeAttachmentRange,
  describeCasterTargetBondAttachment,
  describeHeldWeaponAttachment,
  describeObjectFilter,
  describeRange,
  describeSpellSpatialManifestationAttachment,
  describeTargetSelection,
  describeTransferEvent,
} from "./tracer-rule-labels.ts";
import type { IdGen } from "./tracer-rule-labels.ts";

export function traceAttachment(
  a: Attachment,
  range: Range,
  nodes: TraceNode[],
  ids: IdGen,
): TraceNodeId {
  const id = ids("att");
  switch (a.kind) {
    case "self": {
      nodes.push({
        id,
        category: "attachment",
        atomKind: "self",
        label: `self\nrange ${describeRange(range)}`,
      });
      return id;
    }
    case "target": {
      const selectionLabel = describeTargetSelection(a.selection);
      nodes.push({
        id,
        category: "attachment",
        atomKind: "target",
        label: `target\n${selectionLabel}\nrange ${describeAttachmentRange(range, a.rangeOrigin)}`,
      });
      return id;
    }
    case "caster_target_bond": {
      nodes.push({
        id,
        category: "attachment",
        atomKind: "caster_target_bond",
        label: describeCasterTargetBondAttachment(a, range),
      });
      return id;
    }
    case "area": {
      const originLabel = describeAreaOrigin(a.origin, range, a.rangeOrigin);
      const occupantLabel = describeAreaOccupantDispositionFilter(
        a.occupantDispositionFilter,
      );
      const perceptionLabel = describeAreaOccupantPerceptionFilter(
        a.occupantPerceptionFilter,
      );
      const exclusionLabel = describeAreaExclusions(a.excludedAreas);
      const unaffectedLabel = describeAreaUnaffectedCreatures(
        a.unaffectedCreatures,
      );
      nodes.push({
        id,
        category: "attachment",
        atomKind: "area",
        label: `area\n${describeAreaShape(a.shape)}\n${originLabel}${occupantLabel}${perceptionLabel}${exclusionLabel}${unaffectedLabel}`,
      });
      return id;
    }
    case "mark": {
      const selectionLabel = describeTargetSelection(a.selection);
      const transferLabel = a.transfer
        ? `\ntransfer on ${describeTransferEvent(a.transfer)} (${a.transfer.cost.kind})`
        : "";
      nodes.push({
        id,
        category: "attachment",
        atomKind: "mark",
        label: `mark\n${selectionLabel}\nrange ${describeAttachmentRange(range, a.rangeOrigin)}${transferLabel}`,
      });
      return id;
    }
    case "object": {
      const countLabel = a.count === 2 ? "2 objects" : "object";
      const filterLabel = describeObjectFilter(a.filter);
      nodes.push({
        id,
        category: "attachment",
        atomKind: "object",
        label: `${countLabel}${filterLabel}\nrange ${describeAttachmentRange(range, a.rangeOrigin)}`,
      });
      return id;
    }
    case "held_weapon": {
      nodes.push({
        id,
        category: "attachment",
        atomKind: "held_weapon",
        label: describeHeldWeaponAttachment(a),
      });
      return id;
    }
    case "location": {
      nodes.push({
        id,
        category: "attachment",
        atomKind: "location",
        label: `location\n${a.description}\nrange ${describeAttachmentRange(range, a.rangeOrigin)}`,
      });
      return id;
    }
    case "spell_spatial_manifestation": {
      nodes.push({
        id,
        category: "attachment",
        atomKind: "spell_spatial_manifestation",
        label: describeSpellSpatialManifestationAttachment(a, range),
      });
      return id;
    }
    case "hole": {
      nodes.push({
        id,
        category: "hole",
        atomKind: "hole",
        label: describeAttachmentHole(a, range),
      });
      return id;
    }
  }
  /* v8 ignore start -- @preserve -- Attachment is a decoded tagged union exhausted above */
  {
    const _exhaustive: never = a;
    throw new Error(`unhandled attachment: ${String(_exhaustive)}`);
  }
  /* v8 ignore stop -- @preserve */
}

export function describeOngoingActionCost(
  cost: import("../surface/types.ts").OngoingActionCost,
): string {
  switch (cost.kind) {
    case "action":
      return "Action";
    case "bonus_action":
      return "Bonus Action";
    case "standard_action":
      return `${cost.action} action`;
  }
  /* v8 ignore start -- @preserve -- OngoingActionCost is a decoded tagged union exhausted above */
  {
    const _: never = cost;
    throw new Error(`unhandled ongoing action cost: ${String(_)}`);
  }
  /* v8 ignore stop -- @preserve */
}
