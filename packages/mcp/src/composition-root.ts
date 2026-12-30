import type {
  BattleInterruptProcedureDeployment,
  BattleProcedureDependencies,
  SelectOfferedInterruptProcedure,
} from "@dnd/battle-runtime";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import type { SrdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  srdUnitCollection,
  type UnitCatalog,
} from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  type CharacterCreationSupportProfile,
} from "@dnd/character-creation-runtime";

import {
  createHttpAdminMirrorPublisher,
  disabledAdminMirrorPublication,
  enabledAdminMirrorPublication,
  type AdminMirrorPublication,
} from "./admin-mirror.ts";
import {
  adminMirrorPublisherInstanceId,
  adminMirrorSessionId,
  type AdminMirrorSessionId,
} from "./admin-mirror-contract.ts";
import {
  createMcpSessionStore,
  type McpSessionStore,
} from "./session-store.ts";
import {
  createDiceSamplingService,
  generatedDiceSeed,
  type DiceSeed,
  type DiceSamplingService,
} from "./dice-sampling-service.ts";
import {
  battleStatBlockExecutionCatalog,
  type McpBattleStatBlockExecutionCatalog,
} from "./battle-stat-block-execution-catalog.ts";

export type McpApplicationServices = {
  /** The installed SRD Units, cited, because the catalog tools show them. */
  readonly unitLibrary: UnitCatalog<UnitRecord>;
  readonly statBlockCatalog: SrdStatBlockCatalog;
  readonly battleStatBlockExecutionCatalog: McpBattleStatBlockExecutionCatalog;
  readonly battleProcedureDependencies: BattleProcedureDependencies;
  readonly interruptProcedureDeployment?: BattleInterruptProcedureDeployment;
  readonly createAdminMirrorPublication: (
    mirrorSessionId: AdminMirrorSessionId,
  ) => AdminMirrorPublication;
  readonly configuredAdminMirrorSessionId: AdminMirrorSessionId;
  readonly characterCreationSupportProfile: CharacterCreationSupportProfile;
};

export type McpPlaySessionRoot = McpApplicationServices & {
  readonly sessionStore: McpSessionStore;
  readonly adminMirrorPublication: AdminMirrorPublication;
  readonly diceSampling: DiceSamplingService;
};

export function createMcpApplicationServices(
  input: {
    readonly characterCreationSupportProfile?: CharacterCreationSupportProfile;
    readonly battleProcedureDependencies?: BattleProcedureDependencies;
    readonly selectOfferedInterruptProcedure?: SelectOfferedInterruptProcedure;
  } = {},
): McpApplicationServices {
  const unitCatalog = buildUnitCatalog({
    collections: [srdUnitCollection],
  });
  if (unitCatalog.tag === "invalid") {
    throw new Error(
      `Invalid SRD Unit catalog for MCP application services: ${JSON.stringify(
        unitCatalog.issues,
      )}`,
    );
  }

  const adminMirror = adminMirrorConfigurationFromEnv();
  const dependencies = new Map(input.battleProcedureDependencies);
  const { selectOfferedInterruptProcedure } = input;
  return {
    unitLibrary: unitCatalog.catalog,
    statBlockCatalog: srdStatBlockCatalog,
    battleStatBlockExecutionCatalog:
      battleStatBlockExecutionCatalog(srdStatBlockCatalog),
    battleProcedureDependencies: dependencies,
    ...(selectOfferedInterruptProcedure === undefined
      ? {}
      : {
          interruptProcedureDeployment: {
            selectOfferedInterruptProcedure,
            dependencies,
          },
        }),
    createAdminMirrorPublication: adminMirror.create,
    configuredAdminMirrorSessionId: adminMirror.sessionId,
    characterCreationSupportProfile:
      input.characterCreationSupportProfile ??
      CHARACTER_CREATION_SUPPORT_PROFILE,
  };
}

export function createMcpPlaySessionRoot(
  applicationServices: McpApplicationServices = createMcpApplicationServices(),
  mirrorSessionId: AdminMirrorSessionId = applicationServices.configuredAdminMirrorSessionId,
  diceSeed: DiceSeed = generatedDiceSeed(),
): McpPlaySessionRoot {
  return {
    ...applicationServices,
    sessionStore: createMcpSessionStore({
      statBlockCatalog: applicationServices.statBlockCatalog,
      unitLibrary: applicationServices.unitLibrary,
    }),
    adminMirrorPublication:
      applicationServices.createAdminMirrorPublication(mirrorSessionId),
    diceSampling: createDiceSamplingService(diceSeed),
  };
}

function adminMirrorConfigurationFromEnv(): {
  readonly sessionId: AdminMirrorSessionId;
  readonly create: (
    mirrorSessionId: AdminMirrorSessionId,
  ) => AdminMirrorPublication;
} {
  const endpoint = process.env.DND_ADMIN_MIRROR_URL;
  const sessionId = process.env.DND_ADMIN_MIRROR_SESSION_ID;
  if (endpoint === undefined || sessionId === undefined) {
    return disabledAdminMirrorConfiguration();
  }
  try {
    const publicationEndpoint = new URL(endpoint);
    return {
      sessionId: adminMirrorSessionId(sessionId),
      create: (mirrorSessionId) =>
        enabledAdminMirrorPublication({
          mirrorSessionId,
          publisher: createHttpAdminMirrorPublisher({
            endpoint: publicationEndpoint,
          }),
          publisherInstanceId: adminMirrorPublisherInstanceId(
            `${process.pid}:${randomUUID()}`,
          ),
        }),
    };
  } catch {
    return disabledAdminMirrorConfiguration();
  }
}

function disabledAdminMirrorConfiguration(): {
  readonly sessionId: AdminMirrorSessionId;
  readonly create: () => AdminMirrorPublication;
} {
  return {
    sessionId: adminMirrorSessionId("disabled"),
    create: disabledAdminMirrorPublication,
  };
}
import { randomUUID } from "node:crypto";
