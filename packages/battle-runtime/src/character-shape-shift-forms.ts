// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-save-gated-shape-shift
//
// The Beasts that a character's spells can turn a creature into, prepared
// before the battle starts. RAW: .references/srd-5.2.1/spells.md, "Polymorph"
// ("That form can be any Beast you choose that has a Challenge Rating equal to
// or less than the target's").
import type { StatBlockId } from "@dnd/shared/game-facts";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import { Result } from "effect";

import type { BattleStatBlockPresentationSource } from "./battle-runtime-context.ts";
import type {
  BattleShapeShiftForm,
  BattleState,
} from "./battle-state-execution.ts";
import { combatantId } from "./identity.ts";
import { projectAuthoredStatBlock } from "./stat-block-authored-projection.ts";
import { admitStatBlockCombatantTemplate } from "./stat-block-combatant-admission.ts";

export type CharacterShapeShiftForms = {
  readonly forms: readonly BattleShapeShiftForm[];
  /** What each form shows, by its Stat Block. Absent without forms. */
  readonly presentations: {
    readonly shapeShiftFormPresentations?: ReadonlyMap<
      StatBlockId,
      BattleStatBlockPresentationSource
    >;
  };
};

type PreparedForm = {
  readonly id: StatBlockId;
  readonly form: BattleShapeShiftForm;
  readonly presentation: BattleStatBlockPresentationSource;
};

/** Any creature can take the form, so nothing here depends on who does. */
const FORM_TAKER_ID = combatantId("shape-shift-form");
const preparedForms = new WeakMap<StatBlockRecord, PreparedForm | null>();

/** The forms battle can run; a Beast it can't run is no choice of the spell. */
export function characterShapeShiftForms(
  spellcasting:
    | { readonly shapeShiftStatBlocks?: readonly StatBlockRecord[] }
    | undefined,
): CharacterShapeShiftForms {
  const prepared = (spellcasting?.shapeShiftStatBlocks ?? []).flatMap(
    (record) => {
      const form = preparedForm(record);
      return form === null ? [] : [form];
    },
  );
  return {
    forms: prepared.map(({ form }) => form),
    presentations:
      prepared.length === 0
        ? {}
        : {
            shapeShiftFormPresentations: new Map(
              prepared.map(({ id, presentation }) => [id, presentation]),
            ),
          },
  };
}

function preparedForm(record: StatBlockRecord): PreparedForm | null {
  const known = preparedForms.get(record);
  if (known !== undefined) return known;
  const form = prepareForm(record);
  preparedForms.set(record, form);
  return form;
}

function prepareForm(record: StatBlockRecord): PreparedForm | null {
  const projection = projectAuthoredStatBlock(record);
  if (Result.isFailure(projection)) return null;
  const { runtime, presentation } = projection.success;
  const { challengeRating } = runtime;
  if (typeof challengeRating !== "number") return null;
  if (runtime.statBlock.creatureType !== "beast") return null;
  const template = admitStatBlockCombatantTemplate(runtime, FORM_TAKER_ID);
  return Result.isFailure(template)
    ? null
    : {
        id: record.id,
        form: { challengeRating, template: template.success },
        presentation,
      };
}

/** The battle with the forms that one more character's spells can give. */
export function battleWithShapeShiftForms(
  state: BattleState,
  admission:
    | { readonly shapeShiftForms: readonly BattleShapeShiftForm[] }
    | undefined,
): BattleState {
  const forms = admission?.shapeShiftForms ?? [];
  const known = state.shapeShiftForms ?? [];
  const knownIds = new Set(known.map(({ template }) => template.statBlockId));
  const [first, ...others] = [
    ...known,
    ...forms.filter(({ template }) => !knownIds.has(template.statBlockId)),
  ];
  return first === undefined
    ? state
    : { ...state, shapeShiftForms: [first, ...others] };
}
