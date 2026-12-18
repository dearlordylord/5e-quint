import type {
  SpellInvocationAdmittedByRegisteredProcedure,
  SpellProcedureDeclaration,
} from "./profile.ts";
import type { SpellProcedureMechanicsFacts } from "./spell-mechanics-admission.ts";
import { sourceTurnTranslationPersistentAreaSaveDamageProfile } from "./source-turn-translation-persistent-area-save-damage.ts";
import { collisionRepositionPersistentAreaSaveDamageProfile } from "./collision-reposition-persistent-area-save-damage.ts";
import { stationaryPersistentAreaSaveDamageProfile } from "./stationary-persistent-area-save-damage.ts";
import { originAttachedPersistentAreaSaveDamageProfile } from "./origin-attached-persistent-area-save-damage.ts";
import { directedRepositionPersistentAreaSaveDamageProfile } from "./directed-reposition-persistent-area-save-damage.ts";
type PersistentAreaSaveDamageAdmissionResult =
  | ReturnType<
      typeof sourceTurnTranslationPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof collisionRepositionPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<typeof stationaryPersistentAreaSaveDamageProfile.admitMechanics>
  | ReturnType<
      typeof directedRepositionPersistentAreaSaveDamageProfile.admitMechanics
    >
  | ReturnType<
      typeof originAttachedPersistentAreaSaveDamageProfile.admitMechanics
    >;
type PersistentAreaSaveDamageAdmissionIssue = Extract<
  PersistentAreaSaveDamageAdmissionResult,
  {
    readonly tag: "unsupported";
  }
>["issues"][number];
export declare const persistentAreaSaveDamageProfile: SpellProcedureDeclaration<
  "persistentAreaSaveDamage",
  SpellInvocationAdmittedByRegisteredProcedure<"persistentAreaSaveDamage">,
  SpellProcedureMechanicsFacts,
  PersistentAreaSaveDamageAdmissionIssue
>;
export {};
