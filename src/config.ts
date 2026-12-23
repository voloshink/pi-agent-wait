/**
 * Operator-tunable limits, read from the environment at extension load time.
 *
 * Upstream ships fixed constants; this fork exposes each one as an env var so
 * an operator can raise the budgets for their own agent runs. Invalid values
 * never throw: they fall back to the default and surface a warning on the next
 * session_start, because a bad number must not take the wait tools down.
 */

export interface WaitLimits {
  /** Total blocking-wait budget shared by a single agent run. */
  agentRunBudgetSeconds: number;
  /** Per-call cap for the generic `wait` tool. */
  maxGenericWaitSeconds: number;
  /** Per-call cap for `wait_for_background_task`. */
  maxTaskWaitSeconds: number;
  /** Consecutive unattended yields allowed before user input is required. */
  maxConsecutiveYields: number;
}

export interface WaitLimitsResult {
  limits: WaitLimits;
  /** Human-readable complaints about env vars that were ignored. */
  warnings: string[];
}

export const DEFAULT_WAIT_LIMITS: WaitLimits = {
  agentRunBudgetSeconds: 900,
  maxGenericWaitSeconds: 300,
  maxTaskWaitSeconds: 900,
  maxConsecutiveYields: 8,
};

/** Env var name for each limit, all under one PI_AGENT_WAIT_ prefix. */
export const WAIT_LIMIT_ENV_VARS: Record<keyof WaitLimits, string> = {
  agentRunBudgetSeconds: "PI_AGENT_WAIT_BUDGET_SECONDS",
  maxGenericWaitSeconds: "PI_AGENT_WAIT_MAX_SECONDS",
  maxTaskWaitSeconds: "PI_AGENT_WAIT_TASK_MAX_SECONDS",
  maxConsecutiveYields: "PI_AGENT_WAIT_MAX_YIELDS",
};

type EnvLike = Record<string, string | undefined>;

/** Declared locally: the package has no @types/node dependency. */
declare const process: { env: EnvLike } | undefined;

function readPositiveInt(
  env: EnvLike,
  envVar: string,
  fallback: number,
  warnings: string[],
): number {
  const raw = env[envVar];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    warnings.push(
      `${envVar}=${raw} is not a positive integer; using the default ${fallback}.`,
    );
    return fallback;
  }
  return value;
}

/** Parse the limits from an env object; defaults to the real process env. */
export function loadWaitLimits(env?: EnvLike): WaitLimitsResult {
  const source: EnvLike = env ?? (typeof process === "undefined" ? {} : process.env);
  const warnings: string[] = [];
  const limits = {} as WaitLimits;

  for (const key of Object.keys(DEFAULT_WAIT_LIMITS) as (keyof WaitLimits)[]) {
    limits[key] = readPositiveInt(
      source,
      WAIT_LIMIT_ENV_VARS[key],
      DEFAULT_WAIT_LIMITS[key],
      warnings,
    );
  }

  if (limits.agentRunBudgetSeconds < limits.maxGenericWaitSeconds) {
    warnings.push(
      `${WAIT_LIMIT_ENV_VARS.agentRunBudgetSeconds} (${limits.agentRunBudgetSeconds}s) is below ` +
        `${WAIT_LIMIT_ENV_VARS.maxGenericWaitSeconds} (${limits.maxGenericWaitSeconds}s); ` +
        "blocking waits will be clamped to the remaining budget.",
    );
  }

  return { limits, warnings };
}
