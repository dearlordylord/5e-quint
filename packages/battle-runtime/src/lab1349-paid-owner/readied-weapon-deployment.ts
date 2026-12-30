import type {
  BattleInterruptProcedureDeployment,
  BattleProcedureRoute,
} from "../battle-procedure-route.ts";
import { resolveCoreReadiedWeaponAttack } from "./candidate-readied-weapon.ts";

const implementationId = "lab1349/readied-weapon-core";
const resolve: BattleProcedureRoute["resolve"] = ({ input }) => {
  const subject = input.subject;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedAttack"
  )
    throw new Error("Expected the admitted readied weapon.");
  return resolveCoreReadiedWeaponAttack({ ...input, subject });
};

// Deployment is explicit in lab callers; the production dispatcher is unchanged.
export const readiedWeaponDeployment: BattleInterruptProcedureDeployment = {
  selectOfferedInterruptProcedure: (subject) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "releaseReadiedAttack"
      ? implementationId
      : undefined,
  dependencies: new Map([[implementationId, resolve]]),
};
