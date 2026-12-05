import type { SdkPlayerAdmission } from "./run-sdk-player.ts";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { relative, resolve } from "node:path";

import {
  benchmarkContextDeliveryForRole,
  benchmarkContextForRole,
  BenchmarkContextDeliveryEvidenceSchema,
} from "./benchmark-context.ts";
import {
  consumerPermissionProfileAvailable,
  createConsumerCodexHome,
} from "./sdk-player/consumer-codex-profile.ts";
import {
  buildConsumerDistribution,
  type ContextDelivery,
} from "./sdk-player/consumer-distribution.ts";
import { PLAYER_CONTINUATION_PROTOCOL_REMINDER } from "./sdk-player/continuation-contract.ts";
import {
  parseSdkTranscript,
  sdkInitialTurnProjectionEvidence,
} from "./sdk-player/sdk-transcript.ts";
import { admittedScenarioIdentity } from "./scenario-admission.ts";
import {
  artifactAuthorityForBytes,
  readRunnerOwnedJsonLines,
} from "./artifact-authority.ts";
import {
  retainAdmittedScenarioStagePlan,
  retainedScenarioStageFactsPath,
  retainedScenarioStagePlanFindingsPath,
  retainedScenarioStagePlanPath,
  validateAdmittedScenarioStagePlanEvidence,
} from "./stage-plan-authority.ts";
import { executionStartAuthority } from "./sdk-player/supervisor-initialization.ts";
import { evaluateScenarioCharacters } from "./sdk-player/scenario-character-runtime.ts";
import {
  RAW_SWARM_STAGE_PLAN_REASONS,
  stagePlanEntry,
  validateScenarioStagePlan,
} from "./scenario-stage-plan.ts";
import {
  currentGitRevision,
  GitShaSchema,
  isJsonRecord,
  repoRoot,
  sha256Canonical,
  StartedAtSchema,
  type ScenarioId,
} from "./transcript.ts";
import { Result, Match, Schema } from "effect";
import {
  runCodexInvocation,
  terminateOwnedProcess,
  type ModelInvocationRun,
  type SpawnedCodexProcess,
} from "./model-telemetry.ts";
import {
  PlayerExecutionStateSchema,
  playerContinuationEvidence,
  type PlayerEvidenceState,
} from "./player-continuation-evidence.ts";
import {
  findingsArtifactPath,
  projectExecutionFindings,
  findingsCheckpointArtifactPath,
  writeFindingsProjection,
} from "./findings.ts";
import { projectTranscriptlessFindings } from "./generation-findings.ts";
import {
  findAuthorableScenarioInCatalogue,
  readRawSwarmCatalogue,
  ScenarioExecutionRecordSchema,
} from "./scenario-catalogue.ts";

const PLAYER_MODEL = "gpt-5.6-sol";
const PLAYER_REASONING_EFFORT = "medium";

function fail(message: string): never {
  throw new Error(message);
}

function runCommand(
  command: string,
  args: readonly string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
): void {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (result.error !== undefined) throw result.error;
  if (result.signal !== null) fail(`${command} stopped by ${result.signal}.`);
  if (result.status !== 0) {
    fail(`${command} exited with status ${String(result.status)}.`);
  }
}

function retainRun(player: string, trusted: string, output: string): void {
  mkdirSync(output, { recursive: true });
  const retained = [
    "SCENARIO.md",
    "SCENARIO_REVIEW.json",
    "OBSERVATION.json",
    "agent.log",
    "attempt.ts",
  ];
  for (const name of retained) {
    const source = resolve(player, name);
    if (existsSync(source)) copyFileSync(source, resolve(output, name));
  }
  const evidence = resolve(trusted, "evidence");
  if (existsSync(evidence)) {
    cpSync(evidence, resolve(output, "evidence"), { recursive: true });
  }
}

function emitExecutionFindings(output: string): void {
  const transcriptPath = resolve(output, "evidence/sdk-calls.jsonl");
  if (!existsSync(transcriptPath)) return;
  const projection = projectExecutionFindings({
    transcriptPath,
    evidenceSetDirectory: output,
    reviewPaths: [],
    scenarioReviewPaths: [],
    generationLedgerPaths: [],
    issueLinks: [],
  });
  writeFindingsProjection({
    projection,
    path: findingsCheckpointArtifactPath(output),
  });
}

export type SdkPlayerExecutionFailure = Readonly<{
  readonly kind: "unreapedSupervisorCleanup" | "evidenceRetentionFailure";
  readonly reason: string;
}>;

export type SdkPlayerExecutionFinalization =
  | Readonly<{
      readonly tag: "reaped";
    }>
  | Readonly<{
      readonly tag: "failed";
      readonly failure: SdkPlayerExecutionFailure;
    }>;

export type SdkPlayerExecutionDirectories = Readonly<{
  readonly scratch: string;
  readonly trusted: string;
  readonly codexHome: string;
  readonly output: string;
}>;

function removeSdkPlayerTemporaryDirectories(
  directories: SdkPlayerExecutionDirectories,
): void {
  rmSync(directories.scratch, { recursive: true });
  rmSync(directories.trusted, { recursive: true });
  rmSync(directories.codexHome, { recursive: true });
}

/**
 * Settle the runner-owned SDK supervisor before finalizing evidence and
 * deciding whether diagnostics may be removed.  The reaped callback owns the
 * success artifact path and runs before temporary roots are removed.  An
 * unreaped supervisor or failed evidence retention is a fatal execution
 * failure; temporary roots and partial output remain available for post-mortem
 * evidence.
 */
export async function finalizeSdkPlayerExecution(input: {
  readonly supervisorProcess: SpawnedCodexProcess | undefined;
  readonly detached: boolean;
  readonly directories: SdkPlayerExecutionDirectories;
  readonly onReaped: () => void | Promise<void>;
}): Promise<SdkPlayerExecutionFinalization> {
  const termination =
    input.supervisorProcess === undefined
      ? ({ tag: "reaped" } as const)
      : await terminateOwnedProcess(input.supervisorProcess, {
          detached: input.detached,
        });
  if (termination.tag === "reaped") {
    try {
      await input.onReaped();
    } catch (error: unknown) {
      const failure: SdkPlayerExecutionFailure = {
        kind: "evidenceRetentionFailure",
        reason: error instanceof Error ? error.message : String(error),
      };
      return {
        tag: "failed",
        failure,
      };
    }
    removeSdkPlayerTemporaryDirectories(input.directories);
    return { tag: "reaped" };
  }
  const failure: SdkPlayerExecutionFailure = {
    kind: "unreapedSupervisorCleanup",
    reason: termination.reason,
  };
  return {
    tag: "failed",
    failure,
  };
}

function sdkPlayerExecutionFailureMessage(
  failure: SdkPlayerExecutionFailure,
): string {
  return `${failure.kind}: ${failure.reason}`;
}

function emitTranscriptlessFindings(input: {
  readonly output: string;
  readonly executionStartPath: string;
  readonly scenarioId: ScenarioId;
  readonly gitSha: string;
  readonly startedAt: string;
  readonly stage: "generation" | "character-authoring" | "setup-authoring";
  readonly category:
    | "scenario-author-defect"
    | "experiment-boundary-obstruction"
    | "model-controller-mistake";
  readonly kind:
    | "generation-rejection"
    | "character-obstruction"
    | "setup-obstruction"
    | "informational-observation";
  readonly summary: string;
  readonly detail: string;
  readonly authorityPaths?: readonly {
    readonly role: string;
    readonly path: string;
  }[];
  readonly pointerAuthorityRole?: string;
}): void {
  const projection = projectTranscriptlessFindings({
    authorityPaths: [
      { role: "execution", path: input.executionStartPath },
      ...(input.authorityPaths ?? []),
    ],
    stage: input.stage,
    category: input.category,
    kind: input.kind,
    summary: input.summary,
    detail: input.detail,
    ...(input.pointerAuthorityRole === undefined
      ? {}
      : { pointerAuthorityRole: input.pointerAuthorityRole }),
  });
  writeFindingsProjection({
    projection,
    path: findingsArtifactPath(input.output),
  });
}

function playerEvidenceState(
  trusted: string,
  player: string,
): PlayerEvidenceState {
  const transcriptPath = resolve(trusted, "evidence/sdk-calls.jsonl");
  const transcript = parseSdkTranscript(
    readRunnerOwnedJsonLines(trusted, transcriptPath),
  );
  if (transcript.tag === "invalid") fail(transcript.message);
  const continuationEvidence = playerContinuationEvidence({
    transcriptHeaderSha256: sha256Canonical(transcript.value.header),
    observations: existsSync(resolve(trusted, "evidence/observations.jsonl"))
      ? readRunnerOwnedJsonLines(
          trusted,
          resolve(trusted, "evidence/observations.jsonl"),
        )
      : [],
    callContinuations: transcript.value.calls.map(
      ({ continuation }) => continuation,
    ),
  });
  if (continuationEvidence.tag === "invalid") {
    fail(continuationEvidence.message);
  }
  const recordedContinuation = continuationEvidence.lastContinuation;
  if (recordedContinuation !== undefined) {
    const responsePath = resolve(trusted, "player-response.json");
    if (!existsSync(responsePath)) {
      fail("Recorded SDK continuation has no retained player response.");
    }
    const response: unknown = JSON.parse(readFileSync(responsePath, "utf8"));
    if (
      !isJsonRecord(response) ||
      !isJsonRecord(response.observation) ||
      response.observation.continuation !== recordedContinuation
    ) {
      fail(
        "Retained player response does not match the canonical continuation.",
      );
    }
    copyFileSync(responsePath, resolve(player, "OBSERVATION.json"));
  } else if (
    transcript.value.header.characterOutcome === "ready" &&
    transcript.value.header.setupOutcome === "ready"
  ) {
    const projectionEvidence = sdkInitialTurnProjectionEvidence(
      transcript.value.header,
    );
    if (projectionEvidence.kind === "notRecorded") {
      fail(
        "An active SDK Execution requires recorded initial turn projection evidence.",
      );
    }
    const initialObservation: unknown = JSON.parse(
      readFileSync(
        resolve(trusted, "evidence/initial-observation.json"),
        "utf8",
      ),
    );
    if (
      !isJsonRecord(initialObservation) ||
      !isJsonRecord(initialObservation.projection) ||
      initialObservation.transcriptHeaderSha256 !==
        sha256Canonical(transcript.value.header) ||
      initialObservation.continuation !== 0 ||
      initialObservation.kind !== "awaitingFirstContinuation" ||
      sha256Canonical(initialObservation.projection) !==
        projectionEvidence.sha256 ||
      sha256Canonical(initialObservation.projection) !==
        sha256Canonical(projectionEvidence.projection)
    ) {
      fail("Initial player observation does not match the exact transcript.");
    }
    copyFileSync(
      resolve(trusted, "evidence/initial-observation.json"),
      resolve(player, "OBSERVATION.json"),
    );
  }
  const prefix = Schema.decodeUnknownResult(
    Schema.Struct({ run: PlayerExecutionStateSchema }),
  )(
    JSON.parse(
      readFileSync(resolve(trusted, "evidence/frozen-prefix.json"), "utf8"),
    ),
  );
  if (Result.isFailure(prefix))
    fail("Player frozen-prefix evidence is invalid.");
  const finalArtifactExists = existsSync(
    resolve(trusted, "evidence/final.json"),
  );
  if ((prefix.success.run.kind === "playerConcluded") !== finalArtifactExists) {
    fail("Player terminal state and final artifact disagree.");
  }
  return Match.value(prefix.success.run).pipe(
    Match.when(
      { kind: "active" },
      (): PlayerEvidenceState => ({
        tag: "active",
        recordedContinuations: continuationEvidence.recordedContinuations,
      }),
    ),
    Match.when(
      { kind: "playerConcluded" },
      (): PlayerEvidenceState => ({
        tag: "concluded",
        recordedContinuations: continuationEvidence.recordedContinuations,
      }),
    ),
    Match.when(
      { kind: "playerObstructed" },
      ({ obstruction }): PlayerEvidenceState => ({
        tag: "obstructed",
        obstruction,
        recordedContinuations: continuationEvidence.recordedContinuations,
      }),
    ),
    Match.exhaustive,
  );
}

export type PlayerInvocationDisposition =
  | Readonly<{
      readonly tag: "completed";
      readonly output: string;
    }>
  | Readonly<{
      readonly tag: "obstructed";
      readonly obstruction: Extract<
        PlayerEvidenceState,
        { readonly tag: "obstructed" }
      >["obstruction"];
      readonly recordedContinuations: number;
    }>;

/**
 * Reconcile process lifecycle and frozen player evidence before choosing a
 * disposition.  A terminal SDK obstruction is diagnostic success even when
 * Codex exits nonzero or cannot retain its final message.
 */
export function reconcilePlayerInvocation(
  lifecycle: ModelInvocationRun<string, "expectedLastMessage">,
  evidence: PlayerEvidenceState,
): Result.Result<PlayerInvocationDisposition, string> {
  if (lifecycle.tag === "failed") {
    return evidence.tag === "obstructed"
      ? Result.succeed({
          tag: "obstructed",
          obstruction: evidence.obstruction,
          recordedContinuations: evidence.recordedContinuations,
        })
      : Result.fail(
          `Player agent invocation failed: ${lifecycle.cause.reason}`,
        );
  }
  if (evidence.tag === "active") {
    return Result.fail(
      `Player agent exited after ${String(evidence.recordedContinuations)} continuations without a recorded conclusion.`,
    );
  }
  if (evidence.tag === "obstructed") {
    return Result.succeed({
      tag: "obstructed",
      obstruction: evidence.obstruction,
      recordedContinuations: evidence.recordedContinuations,
    });
  }
  return Result.succeed({ tag: "completed", output: lifecycle.output.value });
}

export async function executeSdkPlayer({
  acceptedScenarioId,
  acceptedExecutionId,
  acceptedEvidenceSetId,
  requestedImplementationGitSha,
  instructionalFallback,
  output,
  scenarioPath,
  setupPath,
  charactersPath,
  scenarioReviewPath,
  benchmarkContext,
  stagePlan,
}: SdkPlayerAdmission): Promise<void> {
  const requestedBenchmarkProfile = benchmarkContext?.profile;
  const benchmarkContextPath = benchmarkContext?.path;
  const customStagePlanPath = stagePlan?.path;
  const customStagePlanFindingsPath = stagePlan?.findingsPath;
  const catalogue = readRawSwarmCatalogue({
    repositoryRoot: repoRoot,
    scenarioDirectory: resolve(
      repoRoot,
      "scripts/raw-swarm/sdk-player/scenarios",
    ),
    evidenceDirectory: resolve(repoRoot, "scripts/raw-swarm/out"),
  });
  if (Result.isFailure(catalogue)) {
    fail(
      `Scenario admission catalogue is invalid: ${JSON.stringify(catalogue.failure)}`,
    );
  }
  const admittedCatalogueScenario = findAuthorableScenarioInCatalogue({
    catalogue: catalogue.success,
    scenarioId: acceptedScenarioId,
  });
  if (Result.isFailure(admittedCatalogueScenario))
    fail(admittedCatalogueScenario.failure);
  const revision = currentGitRevision();
  if (revision.tag === "dirty") {
    fail("SDK player recording requires a clean Git worktree.");
  }
  const currentGitSha = Schema.decodeUnknownResult(GitShaSchema)(revision.sha);
  if (Result.isFailure(currentGitSha)) fail(currentGitSha.failure.message);
  if (
    requestedImplementationGitSha !== undefined &&
    requestedImplementationGitSha !== currentGitSha.success
  ) {
    fail(
      `--implementation-git-sha does not match the current clean Git revision: expected ${requestedImplementationGitSha}, current ${currentGitSha.success}.`,
    );
  }
  const gitSha = requestedImplementationGitSha ?? currentGitSha.success;
  const startedAtResult = Schema.decodeUnknownResult(StartedAtSchema)(
    new Date().toISOString(),
  );
  if (Result.isFailure(startedAtResult)) fail(startedAtResult.failure.message);
  const executionStart = executionStartAuthority({
    type: "raw-swarm-execution-start",
    schemaVersion: 1,
    executionId: acceptedExecutionId,
    evidenceSetId: acceptedEvidenceSetId,
    scenarioId: acceptedScenarioId,
    gitSha,
    startedAt: startedAtResult.success,
  });
  if (existsSync(output)) {
    fail(`Refusing to overwrite SDK player evidence: ${output}`);
  }
  const benchmarkContextEvidence =
    benchmarkContextPath === undefined ||
    requestedBenchmarkProfile === undefined
      ? undefined
      : (() => {
          const deliveredBytes = readFileSync(benchmarkContextPath);
          const expectedBytes = Buffer.from(
            benchmarkContextForRole(requestedBenchmarkProfile, "player"),
            "utf8",
          );
          if (!deliveredBytes.equals(expectedBytes)) {
            fail(
              "--benchmark-context-path does not contain the canonical context for its profile and player role.",
            );
          }
          const path = relative(repoRoot, benchmarkContextPath);
          const authority = artifactAuthorityForBytes(path, deliveredBytes);
          const evidence = {
            schemaVersion: 1 as const,
            profile: requestedBenchmarkProfile,
            role: "player" as const,
            ...authority,
          };
          const parsed = Schema.decodeUnknownResult(
            BenchmarkContextDeliveryEvidenceSchema,
            { onExcessProperty: "error" },
          )(evidence);
          if (Result.isFailure(parsed)) fail(parsed.failure.message);
          return parsed.success;
        })();
  const contextDelivery: ContextDelivery<"player"> =
    benchmarkContextEvidence === undefined
      ? { tag: "canonicalRoleProjection", role: "player" }
      : benchmarkContextDeliveryForRole(
          benchmarkContextEvidence.profile,
          "player",
        );
  const deliveredContextFileName =
    contextDelivery.tag === "canonicalRoleProjection"
      ? "CAPABILITY_CONTEXT.md"
      : "BENCHMARK_CONTEXT.md";
  if (!existsSync(scenarioPath) || !existsSync(scenarioReviewPath)) {
    fail(
      `Scenario requires adjacent .md and .scenario-review.json files: ${acceptedScenarioId}`,
    );
  }
  const admission = admittedScenarioIdentity({
    scenarioId: acceptedScenarioId,
    scenarioPath,
    reviewPath: scenarioReviewPath,
    recordPath: scenarioPath.replace(/\.md$/, ".scenario.json"),
  });
  if (Result.isFailure(admission)) fail(admission.failure);
  mkdirSync(resolve(output, "evidence"), { recursive: true });
  const executionRecord = Schema.decodeUnknownResult(
    ScenarioExecutionRecordSchema,
    { onExcessProperty: "error" },
  )({
    schemaVersion: 1,
    executionId: acceptedExecutionId,
    scenarioId: acceptedScenarioId,
    evidenceSetId: acceptedEvidenceSetId,
  });
  if (Result.isFailure(executionRecord)) fail(executionRecord.failure.message);
  writeFileSync(
    resolve(output, "execution.json"),
    `${JSON.stringify(executionRecord.success, null, 2)}\n`,
    { flag: "wx" },
  );
  if (benchmarkContextEvidence !== undefined) {
    writeFileSync(
      resolve(output, "evidence/context-delivery.json"),
      `${JSON.stringify(benchmarkContextEvidence, null, 2)}\n`,
      { flag: "wx" },
    );
  }
  const executionStartPath = resolve(output, "evidence/execution-start.json");
  writeFileSync(executionStartPath, executionStart.recordJson, { flag: "wx" });
  const retainedPlan =
    customStagePlanPath === undefined ||
    customStagePlanFindingsPath === undefined
      ? retainAdmittedScenarioStagePlan({
          scenarioId: acceptedScenarioId,
          scenarioPath,
          scenarioSha256: admission.success.scenarioSha256,
          scenarioReviewSha256: admission.success.scenarioReviewSha256,
        })
      : (() => {
          const planPath = customStagePlanPath;
          const findingsPath = customStagePlanFindingsPath;
          if (!existsSync(planPath) || !existsSync(findingsPath)) {
            return Result.fail(
              "Profile stage-plan authorities must both be readable.",
            );
          }
          const plan = validateScenarioStagePlan(
            JSON.parse(readFileSync(planPath, "utf8")),
          );
          if (Result.isFailure(plan)) return Result.fail(plan.failure);
          const validation = validateAdmittedScenarioStagePlanEvidence({
            plan: plan.success,
            findings: JSON.parse(readFileSync(findingsPath, "utf8")),
            scenarioId: acceptedScenarioId,
            scenarioSha256: admission.success.scenarioSha256,
            scenarioReviewSha256: admission.success.scenarioReviewSha256,
          });
          return Result.isFailure(validation)
            ? Result.fail(validation.failure)
            : Result.succeed(plan.success);
        })();
  if (Result.isFailure(retainedPlan)) {
    emitTranscriptlessFindings({
      output,
      executionStartPath,
      scenarioId: acceptedScenarioId,
      gitSha,
      startedAt: executionStart.record.startedAt,
      stage: "generation",
      category: "scenario-author-defect",
      kind: "generation-rejection",
      summary: "Scenario stage planning could not produce a retained plan.",
      detail: retainedPlan.failure,
      authorityPaths: [
        { role: "scenario", path: scenarioPath },
        { role: "scenarioReview", path: scenarioReviewPath },
        ...(existsSync(retainedScenarioStageFactsPath(scenarioPath))
          ? [
              {
                role: "stageFacts",
                path: retainedScenarioStageFactsPath(scenarioPath),
              },
            ]
          : []),
      ],
      pointerAuthorityRole: existsSync(
        retainedScenarioStageFactsPath(scenarioPath),
      )
        ? "stageFacts"
        : "scenario",
    });
    fail(retainedPlan.failure);
  }
  const stagePlanPath = resolve(
    customStagePlanPath ?? retainedScenarioStagePlanPath(acceptedScenarioId),
  );
  const stagePlanFindingsPath = resolve(
    customStagePlanFindingsPath ??
      retainedScenarioStagePlanFindingsPath(acceptedScenarioId),
  );
  if (retainedPlan.success.outcome.tag === "rejected") {
    mkdirSync(output, { recursive: true });
    copyFileSync(scenarioPath, resolve(output, "SCENARIO.md"));
    copyFileSync(scenarioReviewPath, resolve(output, "SCENARIO_REVIEW.json"));
    copyFileSync(stagePlanPath, resolve(output, "STAGE_PLAN.json"));
    if (existsSync(stagePlanFindingsPath)) {
      copyFileSync(
        stagePlanFindingsPath,
        resolve(output, "STAGE_PLAN_FINDINGS.json"),
      );
    }
    writeFileSync(
      resolve(output, "STAGE_PLAN_REJECTION.json"),
      `${JSON.stringify(retainedPlan.success.outcome, null, 2)}\n`,
    );
    emitTranscriptlessFindings({
      output,
      executionStartPath,
      scenarioId: acceptedScenarioId,
      gitSha,
      startedAt: executionStart.record.startedAt,
      stage: "generation",
      category: "scenario-author-defect",
      kind: "generation-rejection",
      summary:
        "Scenario stage planning rejected the candidate before SDK preparation.",
      detail: retainedPlan.success.outcome.reason,
      authorityPaths: [
        { role: "scenario", path: resolve(output, "SCENARIO.md") },
        {
          role: "scenarioReview",
          path: resolve(output, "SCENARIO_REVIEW.json"),
        },
        { role: "stagePlan", path: resolve(output, "STAGE_PLAN.json") },
        ...(existsSync(resolve(output, "STAGE_PLAN_FINDINGS.json"))
          ? [
              {
                role: "stagePlanFindings",
                path: resolve(output, "STAGE_PLAN_FINDINGS.json"),
              },
            ]
          : []),
        {
          role: "stagePlanRejection",
          path: resolve(output, "STAGE_PLAN_REJECTION.json"),
        },
      ],
      pointerAuthorityRole: existsSync(
        resolve(output, "STAGE_PLAN_FINDINGS.json"),
      )
        ? "stagePlanFindings"
        : "stagePlan",
    });
    console.log(
      `Scenario stage plan rejected before SDK player preparation: ${retainedPlan.success.outcome.reason}`,
    );
    return;
  }
  if (!existsSync(charactersPath)) {
    emitTranscriptlessFindings({
      output,
      executionStartPath,
      scenarioId: acceptedScenarioId,
      gitSha,
      startedAt: executionStart.record.startedAt,
      stage: "character-authoring",
      category: "model-controller-mistake",
      kind: "character-obstruction",
      summary:
        "Controller-authored character source was missing after stage planning.",
      detail: `Scenario requires controller-authored .characters.ts after stage planning: ${acceptedScenarioId}`,
      authorityPaths: [
        { role: "scenario", path: scenarioPath },
        { role: "scenarioReview", path: scenarioReviewPath },
        { role: "stagePlan", path: stagePlanPath },
        ...(existsSync(stagePlanFindingsPath)
          ? [
              {
                role: "stagePlanFindings",
                path: stagePlanFindingsPath,
              },
            ]
          : []),
        ...(existsSync(retainedScenarioStageFactsPath(scenarioPath))
          ? [
              {
                role: "stageFacts",
                path: retainedScenarioStageFactsPath(scenarioPath),
              },
            ]
          : []),
      ],
      pointerAuthorityRole: "stagePlan",
    });
    fail(
      `Scenario requires controller-authored .characters.ts after stage planning: ${acceptedScenarioId}`,
    );
  }
  const characterStage = stagePlanEntry(
    retainedPlan.success,
    "scenarioCharacterAuthoring",
  );
  if (characterStage?.decision === "skipped") {
    const evaluatedCharacters =
      await evaluateScenarioCharacters(charactersPath);
    if (
      evaluatedCharacters.tag !== "ready" ||
      evaluatedCharacters.characterSheets.length !== 0
    ) {
      const detail = Match.value(evaluatedCharacters).pipe(
        Match.when(
          { tag: "ready" },
          ({ characterSheets }) =>
            `Skipped Character Sheet stage returned ${String(characterSheets.length)} sheets.`,
        ),
        Match.when({ tag: "obstructed" }, ({ obstruction }) => obstruction),
        Match.when({ tag: "invalid" }, ({ message }) => message),
        Match.exhaustive,
      );
      emitTranscriptlessFindings({
        output,
        executionStartPath,
        scenarioId: acceptedScenarioId,
        gitSha,
        startedAt: executionStart.record.startedAt,
        stage: "character-authoring",
        category: "model-controller-mistake",
        kind: "character-obstruction",
        summary:
          "Stat-block-only stage plan was not backed by a valid zero-sheet character source.",
        detail,
        authorityPaths: [
          { role: "scenario", path: scenarioPath },
          { role: "scenarioReview", path: scenarioReviewPath },
          { role: "stagePlan", path: stagePlanPath },
          { role: "characters", path: charactersPath },
        ],
        pointerAuthorityRole: "characters",
      });
      fail(detail);
    }
  }
  const scratch = mkdtempSync(resolve(tmpdir(), "dnd-sdk-player-"));
  const trusted = mkdtempSync(resolve(tmpdir(), "dnd-sdk-supervisor-"));
  const codexHome = createConsumerCodexHome();
  let supervisorProcess: ReturnType<typeof spawn> | undefined;
  let supervisorLog: number | undefined;
  let preparationFailure: string | undefined;
  const directories: SdkPlayerExecutionDirectories = {
    scratch,
    trusted,
    codexHome,
    output,
  };
  const closeSupervisorLog = (): void => {
    if (supervisorLog === undefined) return;
    closeSync(supervisorLog);
    supervisorLog = undefined;
  };
  try {
    buildConsumerDistribution({
      destination: scratch,
      trustedDestination: trusted,
      scenarioPath,
      contextDelivery,
    });
    copyFileSync(scenarioReviewPath, resolve(scratch, "SCENARIO_REVIEW.json"));
    mkdirSync(resolve(trusted, "evidence"));
    copyFileSync(stagePlanPath, resolve(trusted, "evidence/stage-plan.json"));
    if (existsSync(stagePlanFindingsPath)) {
      copyFileSync(
        stagePlanFindingsPath,
        resolve(trusted, "evidence/stage-plan-findings.json"),
      );
    }
    copyFileSync(charactersPath, resolve(trusted, "evidence/characters.ts"));
    if (existsSync(setupPath)) {
      copyFileSync(setupPath, resolve(trusted, "evidence/setup.ts"));
    }
    mkdirSync(resolve(scratch, ".requests"));
    mkdirSync(resolve(scratch, ".responses"));
    const profileAvailable = consumerPermissionProfileAvailable(
      codexHome,
      scratch,
    );
    if (!profileAvailable && !instructionalFallback) {
      fail(
        "Codex filesystem isolation is unavailable. Install/configure bubblewrap, or explicitly record the weaker --instructional-isolation fallback.",
      );
    }
    const consumerIsolation = profileAvailable
      ? "permissionProfile"
      : "instructionalFallback";
    runCommand(
      process.execPath,
      executionStart.supervisorInitialization({
        consumerIsolation,
        replaySupervisorSha256: createHash("sha256")
          .update(readFileSync(resolve(trusted, "supervisor.mjs")))
          .digest("hex"),
        scenarioSha256: admission.success.scenarioSha256,
        scenarioReviewSha256: admission.success.scenarioReviewSha256,
      }),
      trusted,
      { ...process.env, RAW_SWARM_PLAYER_ROOT: scratch },
    );
    if (!existsSync(resolve(trusted, "evidence/frozen-prefix.json"))) {
      preparationFailure =
        "Scenario preparation recorded an obstruction; player execution was not started.";
      console.log(
        `Scenario preparation recorded an obstruction; player execution was not started: ${acceptedScenarioId}`,
      );
      return;
    }

    supervisorLog = openSync(resolve(trusted, "supervisor.log"), "w");
    supervisorProcess = spawn(
      process.execPath,
      [
        resolve(trusted, "supervisor.mjs"),
        "serve",
        resolve(scratch, ".requests"),
        resolve(scratch, ".responses"),
      ],
      {
        cwd: trusted,
        env: { ...process.env, RAW_SWARM_PLAYER_ROOT: scratch },
        stdio: ["ignore", supervisorLog, supervisorLog],
        detached: process.platform !== "win32",
      },
    );

    const permissionArgs = profileAvailable
      ? ([] as const)
      : (["--dangerously-bypass-approvals-and-sandbox"] as const);
    const agentLogPath = resolve(trusted, "agent.log");
    const agentFinalPath = resolve(trusted, "evidence/agent-final.txt");
    const result = await runCodexInvocation({
      args: [
        "exec",
        "-C",
        scratch,
        ...permissionArgs,
        "--skip-git-repo-check",
        "--ephemeral",
        "--json",
        "--disable",
        "tool_call_mcp_elicitation",
        "-m",
        PLAYER_MODEL,
        "-c",
        `model_reasoning_effort="${PLAYER_REASONING_EFFORT}"`,
        [
          `Read ${deliveredContextFileName}, PLAYER.md, SCENARIO.md, OBSERVATION.json, and attempt.ts.`,
          "Act as the player described there and continue until the SDK supervisor accepts a playerConcluded outcome or returns a terminalObstruction. Stop immediately after a terminalObstruction; it is retained evidence.",
          "For each tactical continuation, edit only attempt.ts and run `node player-client.mjs attempt.ts`. After the call, reread OBSERVATION.json before replacing the attempt body for the next continuation.",
          "At subjectSelection, discover acts and attempt a surfaced act in the same continuation. At subjectContinuation, resume the retained subject and do not discover fresh acts.",
          PLAYER_CONTINUATION_PROTOCOL_REMINDER.join(" "),
          "Correct compilation or runtime failures that occur before the first SDK call. A returned SDK rejection is frozen evidence; use the next continuation to correct it.",
          "Inspect only the five named scratch-consumer files. Do not enumerate other files, inspect declarations, repository source, internal tests, or prior implementation knowledge.",
          "Do not edit evidence files. Preserve and report an SDK obstruction instead of fabricating support.",
        ].join(" "),
      ],
      cwd: scratch,
      env: { ...process.env, CODEX_HOME: codexHome },
      eventPath: resolve(trusted, "evidence/player-events.jsonl"),
      logPath: agentLogPath,
      ledgerPath: resolve(trusted, "evidence/invocations.jsonl"),
      phase: "player",
      stagePlanReason: RAW_SWARM_STAGE_PLAN_REASONS.player,
      subject: {
        tag: "execution",
        executionId: acceptedExecutionId,
        evidenceSetId: acceptedEvidenceSetId,
        scenarioId: acceptedScenarioId,
      },
      gitSha,
      fallbackInvocationId: randomUUID(),
      model: PLAYER_MODEL,
      reasoningEffort: PLAYER_REASONING_EFFORT,
      operation: {
        tag: "expectedLastMessage",
        expected: {
          path: agentFinalPath,
          decode: (contents) => Result.succeed(contents),
        },
      },
    });
    const evidenceState = playerEvidenceState(trusted, scratch);
    const disposition = reconcilePlayerInvocation(result, evidenceState);
    if (Result.isFailure(disposition)) fail(disposition.failure);
    if (disposition.success.tag === "obstructed") {
      console.log(
        `Player Execution retained a player-protocol obstruction after ${String(disposition.success.recordedContinuations)} continuations: ${disposition.success.obstruction.message}`,
      );
    }
  } catch (error: unknown) {
    preparationFailure = error instanceof Error ? error.message : String(error);
    throw error;
  } finally {
    const finalization = await finalizeSdkPlayerExecution({
      supervisorProcess,
      detached: process.platform !== "win32",
      directories,
      onReaped: () => {
        closeSupervisorLog();
        if (existsSync(resolve(trusted, "evidence/sdk-calls.jsonl"))) {
          const agentLogPath = resolve(trusted, "agent.log");
          if (existsSync(agentLogPath)) {
            copyFileSync(agentLogPath, resolve(scratch, "agent.log"));
          }
          retainRun(scratch, trusted, output);
          emitExecutionFindings(output);
          copyFileSync(
            resolve(trusted, "supervisor.mjs"),
            resolve(output, "replay-supervisor.mjs"),
          );
        } else {
          emitTranscriptlessFindings({
            output,
            executionStartPath,
            scenarioId: acceptedScenarioId,
            gitSha,
            startedAt: executionStart.record.startedAt,
            stage: "setup-authoring",
            category: "experiment-boundary-obstruction",
            kind: "setup-obstruction",
            summary: "SDK player preparation did not produce a transcript.",
            detail:
              preparationFailure ??
              "SDK player preparation ended before a canonical transcript was written.",
            authorityPaths: [
              { role: "scenario", path: scenarioPath },
              { role: "scenarioReview", path: scenarioReviewPath },
              ...(existsSync(stagePlanPath)
                ? [{ role: "stagePlan", path: stagePlanPath }]
                : []),
              ...(existsSync(stagePlanFindingsPath)
                ? [
                    {
                      role: "stagePlanFindings",
                      path: stagePlanFindingsPath,
                    },
                  ]
                : []),
              ...(existsSync(retainedScenarioStageFactsPath(scenarioPath))
                ? [
                    {
                      role: "stageFacts",
                      path: retainedScenarioStageFactsPath(scenarioPath),
                    },
                  ]
                : []),
              ...(existsSync(charactersPath)
                ? [{ role: "characters", path: charactersPath }]
                : []),
              ...(existsSync(setupPath)
                ? [{ role: "setup", path: setupPath }]
                : []),
            ],
            pointerAuthorityRole: existsSync(stagePlanPath)
              ? "stagePlan"
              : "scenario",
          });
        }
      },
    });
    if (finalization.tag === "failed") {
      closeSupervisorLog();
      const failureMessage = sdkPlayerExecutionFailureMessage(
        finalization.failure,
      );
      console.error(failureMessage);
      throw new Error(failureMessage);
    }
  }
  console.log(`SDK player evidence: ${output}`);
}
